import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { checkDomW3c } from '../../src/checks/dom-w3c.js';
import { checkKeyboardFocus } from '../../src/checks/a11y-interaction.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('DOM selectors and keyboard identity', () => {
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

  it('reports a unique selector for empty href and missing alt findings', async () => {
    const page = await browser.newPage();
    await page.goto(server.url + '/home', { waitUntil: 'load' });
    const results = await checkDomW3c(page, 'home', loadCatalogue(), viewport);
    const empty = results.find((r) => r.checkId === 'dom-w3c.empty-href' && r.status === 'fail');
    const img = results.find((r) => r.checkId === 'dom-w3c.img-alt' && r.status === 'fail');
    expect(empty?.evidence[0].content).toMatchObject({ selector: expect.not.stringMatching(/^a$/) });
    expect(img?.evidence[0].content).toMatchObject({ selector: expect.not.stringMatching(/^img$/) });
    await page.close();
  });

  it('does not report a keyboard trap for different links sharing one class', async () => {
    const page = await browser.newPage();
    await page.setContent(
      `<main>${Array.from({ length: 8 }, (_, i) => `<a class="same" href="#${i}">Link ${i}</a>`).join('')}</main>`
    );
    const results = await checkKeyboardFocus(page, 'home', loadCatalogue(), viewport);
    const keyboard = results.find((r) => r.checkId === 'a11y.keyboard');
    expect(keyboard?.status).not.toBe('fail');
    await page.close();
  });
});