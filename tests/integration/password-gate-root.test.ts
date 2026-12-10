import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { gotoPage } from '../../src/browser/playwright-manager.js';

describe('password gate detected without a /password path', () => {
  let server: FixtureServer;
  let browser: Browser;

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
  });

  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  it('fills the password when the gate is served at another path', async () => {
    const page = await browser.newPage();
    await gotoPage(page, server.url + '/gate', 30000, 'store-secret');
    expect(page.url()).toBe(server.url + '/home');
    await page.close();
  });
});