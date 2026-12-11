import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { checkDomW3c } from '../../src/checks/dom-w3c.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('DOM/W3C checks', () => {
  let browser: Browser;
  const catalogue = loadCatalogue();

  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
  });

  async function run(html: string) {
    const page = await browser.newPage({ viewport });
    await page.setContent(html);
    const results = await checkDomW3c(page, 'page', catalogue, viewport);
    await page.close();
    return results;
  }

  it('passes every rule on a clean page', async () => {
    const results = await run(`<!doctype html><html><body>
      <h1>Title</h1><h2>Section</h2>
      <a href="/collection">Shop</a>
      <img src="x.gif" alt="Product" />
      <label for="q">Search</label><input id="q" />
    </body></html>`);
    expect(results.length).toBe(4);
    expect(results.every((r) => r.status === 'pass')).toBe(true);
  });

  it('flags empty href and anchors selectors', async () => {
    const results = await run(`<!doctype html><html><body>
      <a id="cta" href="">Buy</a>
      <div class="card"><a href="">A</a><a href="/ok">B</a></div>
    </body></html>`);
    const fails = results.filter((r) => r.checkId === 'dom-w3c.empty-href' && r.status === 'fail');
    expect(fails).toHaveLength(2);
    expect(fails[0].actual).toContain('href=""');
    const selectors = fails.map((f) => (f.evidence[0].content as Record<string, unknown>).selector);
    expect(selectors).toContain('#cta');
    expect(selectors.some((s) => String(s).includes(':nth-of-type(1)'))).toBe(true);
    expect(fails.every((f) => f.standardRef.length > 0)).toBe(true);
  });

  it('flags images without alt but accepts an empty alt', async () => {
    const results = await run(`<!doctype html><html><body>
      <img src="a.gif" />
      <img src="b.gif" alt="" />
    </body></html>`);
    const fails = results.filter((r) => r.checkId === 'dom-w3c.img-alt' && r.status === 'fail');
    expect(fails).toHaveLength(1);
    const content = fails[0].evidence[0].content as Record<string, unknown>;
    expect(content.src).toBe('a.gif');
    expect(content.property).toBe('dom-w3c.img-alt');
  });

  it('flags skipped heading levels', async () => {
    const results = await run(`<!doctype html><html><body>
      <h1>A</h1><h3>skip</h3><h4>ok</h4>
    </body></html>`);
    const fails = results.filter((r) => r.checkId === 'dom-w3c.heading-order' && r.status === 'fail');
    expect(fails).toHaveLength(1);
    expect(fails[0].actual).toContain('<h3');
  });

  it('flags unlabeled inputs but accepts aria-label, label[for], wrapping label and skips hidden inputs', async () => {
    const results = await run(`<!doctype html><html><body>
      <input id="bad" />
      <input aria-label="ok" />
      <label for="byfor">x</label><input id="byfor" />
      <label>wrapped <input /></label>
      <input type="hidden" />
    </body></html>`);
    const fails = results.filter((r) => r.checkId === 'dom-w3c.input-label' && r.status === 'fail');
    expect(fails).toHaveLength(1);
    expect(String((fails[0].evidence[0].content as Record<string, unknown>).selector)).toContain('#bad');
  });

  it('derives component keys from shopify-section ids and section-ish classes', async () => {
    const results = await run(`<!doctype html><html><body>
      <div id="shopify-section-header"><a href="">one</a></div>
      <div class="product-card"><a href="">two</a></div>
    </body></html>`);
    const keys = results
      .filter((r) => r.checkId === 'dom-w3c.empty-href' && r.status === 'fail')
      .map((r) => (r.evidence[0].content as Record<string, unknown>).componentKey);
    expect(keys).toContain('#shopify-section-header');
    expect(keys).toContain('.product-card');
  });

  it('attaches html-validate diagnostics count as evidence on failures', async () => {
    const results = await run('<!doctype html><html><body><div><p>unclosed<div><a href="">x</a></body></html>');
    const fail = results.find((r) => r.status === 'fail')!;
    const content = fail.evidence[0].content as Record<string, unknown>;
    expect(typeof content.htmlValidateErrors).toBe('number');
  });
});