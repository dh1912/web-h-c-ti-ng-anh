// Tiny local development server for the AI endpoint; production can deploy api/tutor.js to Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import handler from './tutor.js';
import authHandler from './auth.js';
import healthHandler from './health.js';
import { readJsonBody } from '../server/request-body.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { if (process.env.NODE_ENV === 'test') throw new Error('Test mode'); const env = await readFile(path.join(root, '.env'), 'utf8'); for (const line of env.split(/\r?\n/)) { const match = line.match(/^\s*([\w]+)\s*=\s*(.*)\s*$/); if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, ''); } } catch { /* .env is optional */ }
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };

export function createLocalServer({ auth = authHandler, tutor = handler, distDir = path.join(root,'dist'), health = healthHandler } = {}) {
return createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://generativelanguage.googleapis.com https://api.openai.com https://api.groq.com https://api.deepseek.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; worker-src 'self'; media-src 'self' blob:");
  response.setHeader('Permissions-Policy','camera=(), geolocation=(), microphone=(self)');
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/api/health') { await health(request,response); return; }
  if (url.pathname === '/api/auth' || url.pathname.startsWith('/api/auth/') || url.pathname === '/api/progress') {
    const result = await new Promise((resolve) => {
      const headers = {};
      const res = { setHeader(key, value) { headers[key] = value; }, status(code) { this.statusCode = code; return this; }, json(data) { this.setHeader('Content-Type', 'application/json; charset=utf-8'); this.end(JSON.stringify(data)); }, end(body) { resolve({ status: this.statusCode || 200, headers, body }); } };
      Promise.resolve(auth(request, res)).catch(() => resolve({ status: 500, headers: { 'Content-Type': 'application/json' }, body: '{"error":"Lỗi máy chủ."}' }));
    });
    response.writeHead(result.status, result.headers).end(result.body); return;
  }
  if (url.pathname === '/api/tutor') {
    let parsed;
    try { parsed = await readJsonBody(request, 100_000); } catch (error) {
      if (error.message === 'TOO_LARGE') { response.writeHead(413).end(); return; }
      response.writeHead(400, { 'Content-Type': 'application/json' }).end('{"error":"JSON không hợp lệ."}'); return;
    }
    const result = await new Promise((resolve) => { const headers = {}; const res = { setHeader(k, v) { headers[k] = v; }, status(code) { this.code = code; return this; }, json(data) { resolve({ code: this.code || 200, headers, data }); } }; Promise.resolve(tutor({ method: request.method, headers: request.headers, body: parsed }, res)).catch(() => resolve({ code: 500, headers: {}, data: { error: 'Lỗi máy chủ.' } })); });
    response.writeHead(result.code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control':'no-store', ...result.headers }).end(JSON.stringify(result.data)); return;
  }
  if(!['GET','HEAD'].includes(request.method)){response.writeHead(405,{'Allow':'GET, HEAD'}).end();return;}
  if (url.pathname.startsWith('/api/')) { response.writeHead(404, {'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({error:'API không tồn tại.'})); return; }
  let pathname; try { pathname = decodeURIComponent(url.pathname); } catch { response.writeHead(400).end(); return; } if (pathname === '/') pathname = '/index.html';
  const dist = path.resolve(distDir);
  const file = path.resolve(dist, `.${pathname}`);
  if (!file.startsWith(dist + path.sep) || pathname.split('/').some((part) => part.startsWith('.'))) { response.writeHead(403).end(); return; }
  try { const data = await readFile(file); if(pathname==='/sw.js'||pathname==='/index.html') response.setHeader('Cache-Control','no-cache'); response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }).end(data); }
  catch { if (path.extname(pathname)) { response.writeHead(404).end('Không tìm thấy tài nguyên.'); return; } try { const data = await readFile(path.join(dist, 'index.html')); response.writeHead(200, { 'Content-Type': mime['.html'], 'Cache-Control': 'no-cache' }).end(data); } catch { response.writeHead(404).end('Not found'); } }
});

}
const server=createLocalServer();
const port = Number(process.env.PORT || 4174);
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) server.listen(port, '127.0.0.1', () => console.log(`Lingua local server: http://localhost:${port}`));
export default server;