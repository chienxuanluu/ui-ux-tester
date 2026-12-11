import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.join(dirname, 'site');

const routes: Record<string, string> = {
  '/': 'home.html',
  '/home': 'home.html',
  '/collection': 'collection.html'
};

export interface FixtureServer {
  url: string;
  close: () => Promise<void>;
}

export async function startFixtureServer(): Promise<FixtureServer> {
  const server = http.createServer((req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];
    // /password mimics the Shopify storefront password gate; POST unlocks to home.
    if (pathname === '/password' || pathname === '/gate' || pathname === '/gate-401') {
      if (req.method === 'POST') {
        if (pathname === '/gate-401') {
          res.writeHead(401, { 'Content-Type': 'text/plain' });
          res.end('Unauthorized');
          return;
        }
        res.writeHead(302, { Location: '/home' });
        res.end();
        return;
      }
      const html = fs.readFileSync(
        path.join(siteDir, pathname === '/gate-401' ? 'password-401.html' : 'password.html'),
        'utf8'
      );
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    // /pdp intentionally fails to exercise partial-failure handling.
    if (pathname === '/pdp') {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const file = routes[pathname];
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const html = fs.readFileSync(path.join(siteDir, file), 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const url = `http://127.0.0.1:${port}`;

  return {
    url,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      )
  };
}