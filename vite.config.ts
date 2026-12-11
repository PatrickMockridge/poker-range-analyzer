import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ServerResponse } from 'node:http';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite's public/static middleware does not map `/book/` to
 * `public/book/index.html`; without this the SPA fallback would serve the app.
 */
function serveBookIndex(): Plugin {
  const rewrite =
    (bookRoot: string) =>
    (req: Connect.IncomingMessage, res: ServerResponse, next: Connect.NextFunction): void => {
      const original = req.url ?? '';
      const path = original.split('?')[0];
      if (path !== '/book' && path !== '/book/') return next();
      if (!existsSync(resolve(bookRoot, 'book/index.html'))) {
        res.statusCode = 503;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('The book has not been built. Run `npm run book` or `npm run dev:book`.');
        return;
      }
      const queryIndex = original.indexOf('?');
      req.url = `/book/index.html${queryIndex >= 0 ? original.slice(queryIndex) : ''}`;
      next();
    };

  return {
    name: 'poker-book-index',
    configureServer(server) {
      server.middlewares.use(rewrite(server.config.publicDir));
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite(resolve(server.config.root, server.config.build.outDir)));
    },
  };
}

export default defineConfig({
  plugins: [react(), serveBookIndex()],
  base: './',
  worker: { format: 'es' },
});
