import { readFile, stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

const root = resolve(process.argv[2] ?? 'dist/local');
const port = Number(process.argv[3] ?? 5180);

const handler = async (req: IncomingMessage, res: ServerResponse) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    let file = normalize(join(root, urlPath));
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
};

// Loopback only (guardrails phase 1): never bind 0.0.0.0 / :: so LAN peers cannot reach it.
for (const host of ['127.0.0.1', '::1']) {
  createServer(handler)
    .on('error', (err: NodeJS.ErrnoException) => {
      // IPv6 may be unavailable; IPv4 loopback alone is acceptable.
      if (host === '::1' && (err.code === 'EADDRNOTAVAIL' || err.code === 'EAFNOSUPPORT')) return;
      throw err;
    })
    .listen(port, host, () => console.log(`serving ${root} on http://${host.includes(':') ? `[${host}]` : host}:${port}`));
}
