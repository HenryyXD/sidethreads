import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

// Inline style só porque o realce de código (Shiki) gera atributos style; scripts só do próprio app.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

async function fileIn(root: string, urlPath: string): Promise<string | null> {
  let rel: string;
  try {
    rel = decodeURIComponent(urlPath.split('?')[0]!);
  } catch {
    return null;
  }
  if (rel.includes('\0')) return null;
  const full = path.resolve(root, '.' + path.posix.normalize('/' + rel.replaceAll('\\', '/')));
  if (full !== root && !full.startsWith(root + path.sep)) return null;
  const s = await stat(full).catch(() => null);
  return s?.isFile() ? full : null;
}

/** Serve o build do web (produção). Rotas sem extensão caem no index.html; /api fica com a API. */
export async function staticRoutes(app: FastifyInstance, webDir: string) {
  const root = path.resolve(webDir);
  const index = path.join(root, 'index.html');

  app.get('/*', async (req, reply) => {
    const url = req.url;
    if (url === '/api' || url.startsWith('/api/') || url.startsWith('/api?')) return reply.code(404).send({ error: 'not found' });
    let file = await fileIn(root, url);
    if (!file) {
      if (path.posix.extname(url.split('?')[0]!)) return reply.code(404).type('text/plain').send('not found');
      file = index;
    }
    const isAsset = file.startsWith(path.join(root, 'assets') + path.sep);
    return reply
      .header('content-security-policy', CSP)
      .header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer')
      .header('cache-control', isAsset ? 'public, max-age=31536000, immutable' : 'no-cache')
      .type(TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream')
      .send(await readFile(file));
  });
}
