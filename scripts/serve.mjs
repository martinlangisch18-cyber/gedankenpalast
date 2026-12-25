// Lokale Vorschau: node scripts/serve.mjs  ->  http://localhost:8732     Beispielträume: /?demo=2000
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const PORT = Number(process.env.PORT) || 8732, ROOT = join(import.meta.dirname, '..');
const ART = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', webmanifest: 'application/manifest+json', woff2: 'font/woff2', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml' };
http.createServer(async (req, res) => {
  const send = (code, typ, body) => res.writeHead(code, { 'content-type': typ, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(body);
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return send(403, 'text/plain', 'Nein');
  const p = new URL(req.url, 'http://localhost').pathname, f = p === '/' ? 'index.html' : p.slice(1);
  if (!/^(index\.html|app\.css|dna\.(css|js)|sw\.js|manifest\.webmanifest|(js|fonts|icons|img)\/[\w-]+\.(js|woff2|png|webp|svg))$/.test(f)) return send(404, 'text/plain', 'Nicht gefunden');
  try { send(200, ART[f.split('.').pop()], await readFile(join(ROOT, f))); } catch { send(404, 'text/plain', 'Nicht gefunden'); }
}).listen(PORT, '127.0.0.1', () => console.log(`Gedankenpalast: http://localhost:${PORT}`));
