import react from '@vitejs/plugin-react'
import { createReadStream, existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import { defineConfig } from 'vite'

// ONNX Runtime Web loads its runtime (a .mjs file and a .wasm file) from /ort/ at run time, and those
// files are copied into public/ort/ by `npm run setup:ml`. In the dev server, Vite would answer the
// runtime's dynamic import of a file from public/ with a 500, so this serves /ort/ straight from disk
// first. (The built app serves public/ as plain static files, which works.)
function serveOrtRuntime() {
  return {
    name: 'serve-ort-runtime',
    configureServer(server) {
      server.middlewares.use('/ort', function serveFile(request, response, next) {
        const name = basename((request.url ?? '').split('?')[0]);
        const file = join(server.config.root, 'public', 'ort', name);
        if (!/^ort-wasm-simd-threaded[\w.-]*\.(mjs|wasm)$/.test(name) || !existsSync(file)) {
          next();
          return;
        }
        response.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        createReadStream(file).pipe(response);
      });
    },
  };
}

// Proxies API/static paths to the Express backend (see ../centroid-finder/server)
// running on localhost:3000, so the frontend can call relative paths like
// "/api/videos" with no CORS setup needed. Adjust the target if your backend
// runs on a different port.
export default defineConfig({
  plugins: [react(), serveOrtRuntime()],
  // Use the ONNX Runtime Web builds that expect their runtime files from /ort/ instead of bundling a
  // second 29 MB copy of the WebAssembly into the app.
  resolve: { conditions: ['onnxruntime-web-use-extern-wasm'] },
  optimizeDeps: { esbuildOptions: { conditions: ['onnxruntime-web-use-extern-wasm'] } },
  server: {
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3000',
      '/thumbnail': 'http://localhost:3000',
      '/process': 'http://localhost:3000',
      '/results': 'http://localhost:3000',
      // Only /videos/<file> goes to Express. A bare '/videos' is the app's own Video Chooser
      // route, so a plain prefix here would hand that page to the backend (404 on reload).
      '^/videos/.+': 'http://localhost:3000',
    },
  },
})
