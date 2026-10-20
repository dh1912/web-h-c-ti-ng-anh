// Tiny local development server for the AI endpoint; production can deploy api/tutor.js to Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import handler from './tutor.js';
import authHandler from './auth.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { const env = await readFile(path.join(root, '.env'), 'utf8'); for (const line of env.split(/\r?\n/)) { const match = line.match(/^\s*([\w]+)\s*=\s*(.*)\s*$/); if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, ''); } } catch { /* .env is optional */ }
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  if (url.pathname === '/api/auth' || url.pathname.startsWith('/api/auth/') || url.pathname === '/api/progress') {
    const result = await new Promise((resolve) => {
      const headers = {};
      const res = { setHeader(key, value) { headers[key] = value; }, status(code) { this.statusCode = code; return this; }, json(data) { this.setHeader('Content-Type', 'application/json; charset=utf-8'); this.end(JSON.stringify(data)); }, end(body) { resolve({ status: this.statusCode || 200, headers, body }); } };
      Promise.resolve(authHandler(request, res)).catch(() => resolve({ status: 500, headers: { 'Content-Type': 'application/json' }, body: '{"error":"Lỗi máy chủ."}' }));
    });
    response.writeHead(result.status, result.headers).end(result.body); return;
  }
  if (url.pathname === '/api/tutor') {
    let body = ''; for await (const chunk of request) { body += chunk; if (body.length > 100_000) { response.writeHead(413).end(); return; } }
    let parsed; try { parsed = body ? JSON.parse(body) : {}; } catch { response.writeHead(400, { 'Content-Type': 'application/json' }).end('{"error":"JSON không hợp lệ."}'); return; }
    const result = await new Promise((resolve) => { const res = { status(code) { this.code = code; return this; }, json(data) { resolve({ code: this.code || 200, data }); } }; Promise.resolve(handler({ method: request.method, body: parsed }, res)).catch(() => resolve({ code: 500, data: { error: 'Lỗi máy chủ.' } })); });
    response.writeHead(result.code, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result.data)); return;
  }
  let pathname = decodeURIComponent(url.pathname); if (pathname === '/') pathname = '/index.html';
  const file = path.resolve(root, `.${pathname}`);
  if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  try { const data = await readFile(file); response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }).end(data); }
  catch { try { const data = await readFile(path.join(root, 'index.html')); response.writeHead(200, { 'Content-Type': mime['.html'] }).end(data); } catch { response.writeHead(404).end('Not found'); } }
});

const port = Number(process.env.PORT || 4174);
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) server.listen(port, () => console.log(`Lingua local server: http://localhost:${port}`));
export default server;