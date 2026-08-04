import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { parseRawReferences } from './src/utils/parser';
import { resolveSingleReference } from './src/services/resolver';
import { streamZipArchive } from './src/services/exporter';
import { ParseRequest, ResolveSingleRequest, ExportRequest } from './src/types';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // API Routes
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'Reference Index Backend' });
  });

  // 1. Parse raw text endpoint
  app.post('/api/parse', (req: Request, res: Response) => {
    try {
      const { rawText } = req.body as ParseRequest;
      if (!rawText) {
        return res.status(400).json({ error: 'rawText parameter is required.' });
      }

      const items = parseRawReferences(rawText);
      return res.json({ items });
    } catch (err: any) {
      console.error('Parse API error:', err);
      return res.status(500).json({ error: err.message || 'Failed to parse reference text.' });
    }
  });

  // 2. Resolve single reference item endpoint
  app.post('/api/resolve/single', async (req: Request, res: Response) => {
    try {
      const { id, rawText, extractedDoi, userEmail } = req.body as ResolveSingleRequest;
      if (!rawText) {
        return res.status(400).json({ error: 'rawText parameter is required.' });
      }

      const result = await resolveSingleReference(
        id || `ref-${Date.now()}`,
        rawText,
        extractedDoi,
        userEmail
      );

      return res.json(result);
    } catch (err: any) {
      console.error('Resolve Single API error:', err);
      return res.status(500).json({ error: err.message || 'Failed to resolve reference.' });
    }
  });

  // 3. Batch export zip endpoint
  app.post('/api/export', async (req: Request, res: Response) => {
    try {
      const { references, includePdfFolder } = req.body as ExportRequest;
      if (!Array.isArray(references) || references.length === 0) {
        return res.status(400).json({ error: 'No references provided for export.' });
      }

      await streamZipArchive(references, res, includePdfFolder !== false);
    } catch (err: any) {
      console.error('Export API error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: err.message || 'Failed to generate export zip.' });
      }
    }
  });

  // 4. Proxy PDF download endpoint (bypasses browser CORS & extracts PDF from publisher landing pages)
  app.get('/api/proxy-pdf', async (req: Request, res: Response) => {
    const url = req.query.url as string;
    if (!url) return res.status(400).send('URL query parameter is required.');

    async function fetchPdfBuffer(targetUrlStr: string, depth = 0): Promise<{ buffer: Buffer; finalUrl: string } | null> {
      if (depth > 2) return null;

      let targetUrl = targetUrlStr.trim();
      if (targetUrl.startsWith('http://')) {
        targetUrl = 'https://' + targetUrl.slice(7);
      }

      // Convert arXiv standard link to export mirror for high throughput binary fetch
      const arxivMatch = targetUrl.match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})/i);
      if (arxivMatch && !targetUrl.includes('export.arxiv.org')) {
        targetUrl = `https://export.arxiv.org/pdf/${arxivMatch[1]}.pdf`;
      }

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 20000);

        const pdfResp = await fetch(targetUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'application/pdf,application/octet-stream,text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Cache-Control': 'no-cache',
          },
          redirect: 'follow',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!pdfResp.ok) return null;

        const arrayBuffer = await pdfResp.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        if (buffer.length < 100) return null;

        // Search for %PDF magic bytes (0x25, 0x50, 0x44, 0x46) in first 2048 bytes
        const searchSub = buffer.subarray(0, Math.min(buffer.length, 2048));
        if (searchSub.includes('%PDF')) {
          return { buffer, finalUrl: targetUrl };
        }

        // If returned HTML, search for publisher meta tags pointing to direct PDF link
        const textContent = buffer.toString('utf-8', 0, Math.min(buffer.length, 50000));
        if (textContent.includes('<html') || textContent.includes('<!DOCTYPE') || textContent.includes('<HTML')) {
          const pdfMetaMatch = 
            textContent.match(/<meta\s+name=["']citation_pdf_url["']\s+content=["']([^"']+)["']/i) ||
            textContent.match(/<meta\s+content=["']([^"']+)["']\s+name=["']citation_pdf_url["']/i) ||
            textContent.match(/<meta\s+name=["']DC\.identifier["']\s+scheme=["']pdf["']\s+content=["']([^"']+)["']/i);

          if (pdfMetaMatch && pdfMetaMatch[1]) {
            let extractedPdfUrl = pdfMetaMatch[1].trim();
            if (extractedPdfUrl.startsWith('/')) {
              const urlObj = new URL(targetUrl);
              extractedPdfUrl = `${urlObj.origin}${extractedPdfUrl}`;
            }
            return await fetchPdfBuffer(extractedPdfUrl, depth + 1);
          }
        }
      } catch (err) {
        console.warn(`Proxy fetch attempt failed for ${targetUrl}:`, err);
      }
      return null;
    }

    try {
      const result = await fetchPdfBuffer(url);

      if (result) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Length', result.buffer.length.toString());
        res.setHeader('Content-Disposition', 'inline');
        return res.send(result.buffer);
      } else {
        return res.status(422).send('URL did not return a valid PDF binary file.');
      }
    } catch (err: any) {
      console.error('Proxy PDF error:', err);
      return res.status(500).send(err.message || 'Failed to proxy PDF.');
    }
  });

  // Vite development middleware vs production static files
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Reference Index Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
