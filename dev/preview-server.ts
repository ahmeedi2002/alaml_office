/**
 * Local Vite preview server for AI Studio development.
 * Routes all /api/* traffic directly through the exact Cloudflare Worker entry point
 * (`worker/index.ts`) using in-memory D1 + R2 bindings initialized from `migrations/0001_init.sql`.
 *
 * Production deployment uses `wrangler deploy` with `worker/index.ts` and Cloudflare Workers Static Assets.
 */
import express from 'express';
import { createServer as createViteServer } from 'vite';
import worker from '../worker/index';
import { createLocalCloudflareEnv } from './local-cf-env';

const PORT = 3000;

async function startPreviewServer() {
  const app = express();
  const { env } = createLocalCloudflareEnv();

  // Forward all /api/* requests directly to the Cloudflare Worker handler
  app.use('/api', async (req, res) => {
    try {
      const proto = req.header('x-forwarded-proto') || req.protocol || 'http';
      const host = req.header('x-forwarded-host') || req.header('host') || `localhost:${PORT}`;
      const url = `${proto}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const v of value) headers.append(key, v);
        } else {
          headers.set(key, value);
        }
      }

      const method = req.method.toUpperCase();
      let body: Uint8Array | undefined;
      if (method !== 'GET' && method !== 'HEAD') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        body = new Uint8Array(Buffer.concat(chunks));
      }

      const webRequest = new Request(url, {
        method,
        headers,
        body: body && body.byteLength > 0 ? (body as unknown as BodyInit) : undefined,
      });

      const workerResponse = await worker.fetch!(
        webRequest as unknown as Parameters<NonNullable<typeof worker.fetch>>[0],
        env,
        {} as ExecutionContext
      );

      res.status(workerResponse.status);
      workerResponse.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') {
          res.append('Set-Cookie', value);
        } else {
          res.setHeader(key, value);
        }
      });

      const arrayBuffer = await workerResponse.arrayBuffer();
      res.send(Buffer.from(arrayBuffer));
    } catch (err) {
      console.error('Preview Worker bridge error:', err);
      res.status(500).json({ error: 'Preview server bridge error.' });
    }
  });

  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Amal preview server listening on http://localhost:${PORT}`);
  });
}

startPreviewServer();
