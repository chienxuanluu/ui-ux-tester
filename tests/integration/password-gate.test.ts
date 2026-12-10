import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { gotoPage } from '../../src/browser/playwright-manager.js';

describe('storefront password gate', () => {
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

  it('fills the password from the theme environment and reaches the page', async () => {
    const page = await browser.newPage();
    await gotoPage(page, server.url + '/password', 30000, 'store-secret');
    expect(page.url()).toBe(server.url + '/home');
    await page.close();
  });

  it('fails with actionable guidance when no password is available', async () => {
    const page = await browser.newPage();
    await expect(gotoPage(page, server.url + '/password', 30000)).rejects.toThrow(
      /password gate|storefront password/i
    );
    await page.close();
  });
});