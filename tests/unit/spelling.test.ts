import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { checkSpelling } from '../../src/checks/spelling.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('spelling check', () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch();
  });

  afterAll(async () => {
    await browser.close();
  });

  it('flags a misspelling and suggests a correction', async () => {
    const page = await browser.newPage({ viewport });
    await page.setContent('<h1>Recieve your order</h1><p>Normal body copy.</p>');
    const results = await checkSpelling(page, 'home', viewport);
    const failure = results.find((result) => result.status === 'fail');
    expect(failure?.title).toContain('Recieve');
    expect(String(failure?.expected).toLowerCase()).toContain('receive');
    await page.close();
  });

  it('accepts British spellings and brand terms', async () => {
    const page = await browser.newPage({ viewport });
    await page.setContent(
      '<h1>General enquiries</h1><p>Colour and personalisation for Shopify and Monarc.</p>'
    );
    const results = await checkSpelling(page, 'home', viewport);
    expect(results.every((result) => result.status === 'pass')).toBe(true);
    await page.close();
  });
});