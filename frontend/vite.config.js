import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (_err, _req, res) => {
            if (!res || res.headersSent || typeof res.writeHead !== 'function') {
              return;
            }
            res.writeHead(503, {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            });
            res.end(
              JSON.stringify({
                success: false,
                error: {
                  code: 'BACKEND_UNREACHABLE',
                  message:
                    'Local backend service is not reachable on http://127.0.0.1:8787. Start it with npm run dev:backend.',
                },
                meta: {
                  requestId: 'proxy-error',
                },
              })
            );
          });
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
  },
});
