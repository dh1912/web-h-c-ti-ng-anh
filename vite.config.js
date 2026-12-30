import net from 'node:net';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import authHandler from './api/auth.js';
import progressHandler from './api/progress.js';
import tutorHandler from './api/tutor.js';
import { json } from './api/_lib/http.js';

const API_PROXY_HOST = '127.0.0.1';
const API_PROXY_PORT = 4174;

function isApiServerRunning(host = API_PROXY_HOST, port = API_PROXY_PORT, timeoutMs = 100) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const finish = (reachable) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(reachable);
    };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

function localApiFallbackPlugin() {
  return {
    name: 'lingua-local-api-fallback',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '/').split('?')[0];
        if (pathname !== '/api' && !pathname.startsWith('/api/')) {
          next();
          return;
        }

        // If standalone local API server (node api/server.mjs) is running on :4174,
        // let Vite's server.proxy forward the request to it.
        if (await isApiServerRunning()) {
          next();
          return;
        }

        try {
          if (pathname === '/api/auth' || pathname.startsWith('/api/auth/')) {
            await authHandler(req, res);
            return;
          }
          if (pathname === '/api/progress') {
            await progressHandler(req, res);
            return;
          }
          if (pathname === '/api/tutor') {
            await tutorHandler(req, res);
            return;
          }
          json(res, 404, { error: 'API không tồn tại.' });
        } catch (error) {
          console.error('Dev API handler error:', error);
          if (!res.headersSent && !res.writableEnded) {
            json(res, 500, { error: 'Lỗi máy chủ.' });
          }
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  return {
    plugins: [react(), localApiFallbackPlugin()],
    server: {
      proxy: {
        '/api': {
          target: `http://localhost:${API_PROXY_PORT}`,
          changeOrigin: true,
        },
      },
    },
  };
});
