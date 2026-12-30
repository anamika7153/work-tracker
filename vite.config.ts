import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The web app is served from src/web. In development, Vite sends /api calls to the Express server.
export default defineConfig({
  root: 'src/web',
  envDir: '../..',
  plugins: [react()],
  build: { outDir: '../../dist', emptyOutDir: true },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3001' } },
});
