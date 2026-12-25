import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createElement, type FunctionComponent } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer, defineConfig, type Plugin } from 'vite';

/** Puts the page and its CSS in index.html, and asks for the sample early. The first sheet then needs no other file. */
function firstPaint(): Plugin {
  return {
    name: 'first-paint',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      async handler(html, { bundle = {} }) {
        const server = await createServer({
          server: { middlewareMode: true, ws: false },
          appType: 'custom',
          logLevel: 'error',
        });
        try {
          const { App } = (await server.ssrLoadModule('/src/app.tsx')) as {
            App: FunctionComponent;
          };
          const page = renderToString(createElement(App));
          const sample = Object.keys(bundle).find((file) =>
            /sample-.*\.json$/.test(file),
          );
          const style = Object.values(bundle).find((file) =>
            file.fileName.endsWith('.css'),
          );
          if (!sample || style?.type !== 'asset')
            throw new Error('The sample or the CSS is not in the build.');
          // The links in the CSS start at assets/, and the page is one folder up.
          const css = String(style.source).replaceAll(
            'url(./',
            'url(./assets/',
          );
          delete bundle[style.fileName];
          return {
            html: html
              .replace(
                '<div id="root"></div>',
                () => `<div id="root">${page}</div>`,
              )
              .replace(
                /<link rel="stylesheet"[^>]*>/,
                () => `<style>${css}</style>`,
              ),
            tags: [
              {
                tag: 'link',
                attrs: {
                  rel: 'preload',
                  href: `./${sample}`,
                  as: 'fetch',
                  crossorigin: true,
                  fetchpriority: 'low',
                },
              },
            ],
          };
        } finally {
          await server.close();
        }
      },
    },
  };
}

export default defineConfig({
  base: './',
  resolve: { alias: { '@': `${import.meta.dirname}/src` } },
  plugins: [react(), tailwindcss(), firstPaint()],
  worker: { format: 'es' },
  // The engine finds its .wasm file next to itself.
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
