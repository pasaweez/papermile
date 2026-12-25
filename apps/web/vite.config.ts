import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createElement, type FunctionComponent } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer, defineConfig, type Plugin } from 'vite';

/** Puts the page in index.html, and asks for the sample early. The first sheet then needs no script. */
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
          if (!sample) throw new Error('The sample is not in the build.');
          return {
            html: html.replace(
              '<div id="root"></div>',
              () => `<div id="root">${page}</div>`,
            ),
            tags: [
              {
                tag: 'link',
                attrs: {
                  rel: 'preload',
                  href: `./${sample}`,
                  as: 'fetch',
                  crossorigin: true,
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
