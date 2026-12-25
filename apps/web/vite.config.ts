import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  resolve: { alias: { '@': `${import.meta.dirname}/src` } },
  worker: { format: 'es' },
  // The engine finds its .wasm file next to itself.
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
