import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { gotoPage } from '../../src/browser/playwright-manager.js';

const TTL_MS = 300;

describe('password gate re-appearing mid-run', () => {
  let server: FixtureServer;
  let browser: Browser;

  beforeAll(async () => {
    server = await startFixtureServer({ gateBehavior: 'expire-after', unlockTtlMs: TTL_MS });
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  it('re-unlocks when the session expires and still lands on the requested page (FR-001)', async () => {
    const page = await browser.newPage();
    await gotoPage(page, server.url + '/home', 30000, 'store-secret');
    expect(page.url()).toBe(server.url + '/home');

    await new Promise((r) => setTimeout(r, TTL_MS + 200));
    await gotoPage(page, server.url + '/collection', 30000, 'store-secret');

    // The critical assertion: never report the gate form as the tested page.
    expect(page.url()).toBe(server.url + '/collection');
    expect(await page.locator('input[type="password"]').count()).toBe(0);
    expect(await page.locator('h1').innerText()).not.toMatch(/password/i);
    await page.close();
  });

  it('fails loudly with gate guidance when no password is available after expiry (FR-001)', async () => {
    const page = await browser.newPage();
    await gotoPage(page, server.url + '/home', 30000, 'store-secret');
    await new Promise((r) => setTimeout(r, TTL_MS + 200));

    await expect(gotoPage(page, server.url + '/collection', 30000)).rejects.toThrow(
      /password gate|storefront password/i
    );
    await page.close();
  });

  it('reports a rejected password instead of silently testing the gate page', async () => {
    const rejecting = await startFixtureServer({ gateBehavior: 'always-401' });
    const page = await browser.newPage();
    try {
      await expect(gotoPage(page, rejecting.url + '/password', 30000, 'wrong')).rejects.toThrow(
        /rejected|storefront_password|SHOPIFY_STOREFRONT_PASSWORD/i
      );
    } finally {
      await page.close();
      await rejecting.close();
    }
  });
});
