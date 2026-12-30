// Local development/API server for Lingua; production deploys api/*.js to Vercel.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import authHandler from './auth.js';
import progressHandler from './progress.js';
import tutorHandler from './tutor.js';
import { json } from './_lib/http.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.resolve(rootDir, 'dist');
const distIndexFile = path.join(distDir, 'index.html');

try {
  const env = await readFile(path.join(rootDir, '.env'), 'utf8');
  for (const line of env.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '');
    }
  }
} catch {
  // .env is optional
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function hasUnsafePathSegment(pathname) {
  if (pathname.includes('\0') || pathname.includes('\\')) return true;
  const segments = pathname.split('/');
  for (const segment of segments) {
    if (!segment) continue;
    if (segment === '.' || segment === '..' || segment.startsWith('.')) {
      return true;
    }
  }
  return false;
}

async function runApiHandler(apiHandler, request, response) {
  try {
    await apiHandler(request, response);
  } catch (error) {
    console.error('Unhandled API server error:', error);
    if (!response.headersSent && !response.writableEnded) {
      json(response, 500, { error: 'Lỗi máy chủ.' });
    }
  }
}

export function createAppServer({ staticDir = distDir } = {}) {
  const resolvedDistDir = path.resolve(staticDir);
  const resolvedIndexFile = path.join(resolvedDistDir, 'index.html');

  return createServer(async (request, response) => {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);

    if (url.pathname === '/api/auth' || url.pathname.startsWith('/api/auth/')) {
      await runApiHandler(authHandler, request, response);
      return;
    }

    if (url.pathname === '/api/progress') {
      await runApiHandler(progressHandler, request, response);
      return;
    }

    if (url.pathname === '/api/tutor') {
      await runApiHandler(tutorHandler, request, response);
      return;
    }

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      json(response, 404, { error: 'API không tồn tại.' });
      return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, {
        Allow: 'GET, HEAD',
        'Content-Type': 'text/plain; charset=utf-8',
      });
      response.end('Method Not Allowed');
      return;
    }

    const rawPathname = (request.url || '/').split('?')[0];
    let decodedRawPath;
    let decodedPath;
    try {
      decodedRawPath = decodeURIComponent(rawPathname);
      decodedPath = decodeURIComponent(url.pathname);
    } catch {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Bad Request');
      return;
    }

    if (
      hasUnsafePathSegment(rawPathname) ||
      hasUnsafePathSegment(decodedRawPath) ||
      hasUnsafePathSegment(decodedPath)
    ) {
      response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Forbidden');
      return;
    }

    const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const targetFile = path.resolve(resolvedDistDir, relativePath);

    if (targetFile !== resolvedDistDir && !targetFile.startsWith(resolvedDistDir + path.sep)) {
      response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Forbidden');
      return;
    }

    try {
      const fileStat = await stat(targetFile);
      if (fileStat.isFile()) {
        const contentType = MIME_TYPES[path.extname(targetFile).toLowerCase()] || 'application/octet-stream';
        response.writeHead(200, { 'Content-Type': contentType });
        if (request.method === 'HEAD') {
          response.end();
        } else {
          response.end(await readFile(targetFile));
        }
        return;
      }
    } catch {
      // Fall through to SPA fallback inside dist/
    }

    try {
      const indexHtml = await readFile(resolvedIndexFile);
      response.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
      if (request.method === 'HEAD') {
        response.end();
      } else {
        response.end(indexHtml);
      }
    } catch {
      response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(
        'Thư mục dist/ chưa tồn tại. Vui lòng chạy "npm run build" trước khi khởi động máy chủ.',
      );
    }
  });
}

const server = createAppServer({ staticDir: distDir });
const port = Number(process.env.PORT || 4174);

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  server.listen(port, () => console.log(`Lingua local server: http://localhost:${port}`));
}

export { distDir, distIndexFile };
export default server;