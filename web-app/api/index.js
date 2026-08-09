import { getRequestListener } from '@hono/node-server';

// Vercel buffers the request body — disable its parser so the raw stream is available
export const config = { api: { bodyParser: false } };

let listener;

export default async function handler(req, res) {
  if (!listener) {
    const mod = await import('../build/server-bundle/index.js');
    const app = mod.app ?? mod.default;
    listener = getRequestListener(app.fetch.bind(app));
  }

  // Pre-buffer body into req.rawBody so getRequestListener uses the Buffer path
  // instead of Readable.toWeb() which can stall in Vercel's serverless environment
  if (req.method !== 'GET' && req.method !== 'HEAD' && !('rawBody' in req)) {
    req.rawBody = await new Promise((resolve, reject) => {
      const chunks = [];
      req.on('data', chunk => chunks.push(chunk));
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  return listener(req, res);
}
