import { defineConfig } from 'vite';

const target = 'http://127.0.0.1:8787';
export default defineConfig({
  server: { port: 5173, host: true, proxy: { '/api': target, '/socket.io': { target, ws: true } } },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
});
