import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.DRIVE_RIGHT_PREVIEW_PORT || 4175);
// Mirror vercel.json rewrites that serve a root page without .html (/reviews → reviews.html).
const pageRewrites = new Map((JSON.parse(await readFile(resolve(root, 'vercel.json'), 'utf8')).rewrites ?? [])
  .filter((rule) => /^\/[a-z0-9-]+\.html$/.test(rule.destination)).map((rule) => [rule.source, rule.destination]));
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.jpg':'image/jpeg', '.webp':'image/webp', '.avif':'image/avif', '.png':'image/png', '.ttf':'font/ttf', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.mp4':'video/mp4' };
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) { res.writeHead(503, {'Content-Type':'application/json'}).end(JSON.stringify({ok:false,error:'Secure checkout is available in the configured payment environment. This local preview has no payment credentials.'})); return; }
  try {
    const path = pageRewrites.get(url.pathname) ?? decodeURIComponent(url.pathname);
    if (path.split('/').some(p => p.startsWith('.') || ['node_modules','db','docs','data','scripts','draft-artifacts','outputs'].includes(p)) || path.includes('.test.')) throw new Error('Private file');
    let file = resolve(root, '.' + path);
    if (!file.startsWith(root + sep) && file !== root) throw new Error('Invalid path');
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    const type = mime[extname(file)];
    if (!type) throw new Error('Private file');
    res.writeHead(200, {'Content-Type':type,'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}).end(await readFile(file));
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Steer Me Right preview: http://127.0.0.1:${port}`));
