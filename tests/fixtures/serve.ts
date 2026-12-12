import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.join(dirname, 'site');

const routes: Record<string, string> = {
  '/': 'home.html',
  '/home': 'home.html',
  '/collection': 'collection.html',
  '/unstable': 'unstable-element.html',
  '/actions': 'actions.html',
  '/actions-broken': 'actions-broken.html'
};

export interface FixtureServer {
  url: string;
  close: () => Promise<void>;
}

export interface FixtureServerOptions {
  /** 'normal' unlocks on POST; 'always-401' rejects every unlock; 'expire-after' unlocks then re-gates after unlockTtlMs. */
  gateBehavior?: 'normal' | 'always-401' | 'expire-after';
  /** Delay before /slow responds, for navigation-timeout scenarios. */
  slowDelayMs?: number;
  /** With 'expire-after': how long the unlock cookie stays valid. */
  unlockTtlMs?: number;
  /** When set, POST /password requires this value; anything else is rejected with 401. */
  gatePassword?: string;
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => resolve(body));
  });
}

export async function startFixtureServer(options: FixtureServerOptions = {}): Promise<FixtureServer> {
  const gateBehavior = options.gateBehavior ?? 'normal';
  const slowDelayMs = options.slowDelayMs ?? 0;
  const unlockTtlMs = options.unlockTtlMs ?? 0;
  const gatePassword = options.gatePassword;
  const unlockedAt = new Map<string, number>();

  // Serve the gate form pointing back at the path that was actually requested,
  // the way Shopify's storefront gate preserves the return path.
  const gateHtml = (returnTo: string): string =>
    fs
      .readFileSync(path.join(siteDir, 'password.html'), 'utf8')
      .replace('action="/password"', `action="/password?return_to=${encodeURIComponent(returnTo)}"`);

  const isUnlocked = (req: http.IncomingMessage): boolean => {
    if (gateBehavior === 'normal') return false;
    const cookie = req.headers.cookie ?? '';
    const match = cookie.match(/fixture_unlocked=([^;]+)/);
    if (!match) return false;
    if (gateBehavior === 'expire-after') {
      const at = unlockedAt.get(match[1]);
      if (at === undefined) return false;
      if (Date.now() - at > unlockTtlMs) {
        unlockedAt.delete(match[1]);
        return false;
      }
    }
    return true;
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname;
    if (pathname === '/slow') {
      setTimeout(() => {
        const html = fs.readFileSync(path.join(siteDir, 'home.html'), 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      }, slowDelayMs);
      return;
    }
    // /password mimics the Shopify storefront password gate; POST unlocks to home.
    if (pathname === '/password' || pathname === '/gate' || pathname === '/gate-401') {
      if (req.method === 'POST') {
        const returnTo = url.searchParams.get('return_to') || '/home';
        if (pathname === '/gate-401' || gateBehavior === 'always-401') {
          res.writeHead(401, { 'Content-Type': 'text/plain' });
          res.end('Unauthorized');
          return;
        }
        if (gatePassword !== undefined) {
          const body = await readBody(req);
          const submitted = new URLSearchParams(body).get('password');
          if (submitted !== gatePassword) {
            res.writeHead(401, { 'Content-Type': 'text/plain' });
            res.end('Unauthorized');
            return;
          }
        }
        const token = String(Date.now()) + Math.random().toString(36).slice(2);
        unlockedAt.set(token, Date.now());
        res.writeHead(302, {
          'Set-Cookie': `fixture_unlocked=${token}; Path=/`,
          Location: returnTo
        });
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
    // Pages are gated while the fixture simulates a storefront lock.
    if (gateBehavior !== 'normal' && !isUnlocked(req)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(gateHtml(pathname));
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