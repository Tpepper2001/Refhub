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

  // 4. Proxy PDF download endpoint (bypasses browser CORS for client-side JSZip)
  app.get('/api/proxy-pdf', async (req: Request, res: Response) => {
    const url = req.query.url as string;
    if (!url) return res.status(400).send('URL query parameter is required.');

    try {
      let targetUrl = url.trim();
      if (targetUrl.startsWith('http://')) {
        targetUrl = 'https://' + targetUrl.slice(7);
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const pdfResp = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/pdf,application/octet-stream,*/*',
        },
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!pdfResp.ok) {
        return res.status(pdfResp.status).send(`Failed to fetch PDF from upstream (HTTP ${pdfResp.status})`);
      }

      const arrayBuffer = await pdfResp.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Search for %PDF in first 2048 bytes
      const searchSub = buffer.subarray(0, Math.min(buffer.length, 2048));
      if (searchSub.includes('%PDF')) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Length', buffer.length.toString());
        return res.send(buffer);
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
