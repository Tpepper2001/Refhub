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
