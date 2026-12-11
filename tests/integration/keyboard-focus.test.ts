import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { checkKeyboardFocus } from '../../src/checks/a11y-interaction.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('keyboard and focus-visible checks', () => {
  let browser: Browser;
  const catalogue = loadCatalogue();

  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
  });

  async function run(html: string, moveFocus = true) {
    const page = await browser.newPage({ viewport });
    await page.setContent(html);
    if (moveFocus) await page.locator('body').click();
    const results = await checkKeyboardFocus(page, 'page', catalogue, viewport);
    await page.close();
    return results;
  }

  it('passes keyboard and focus-visible on a page with visible focus styles', async () => {
    const results = await run(`<!doctype html><html><head><style>
        button:focus { outline: 2px solid #000; }
      </style></head><body>
        <button>One</button><a href="/x">Link</a>
      </body></html>`);
    const keyboard = results.find((r) => r.checkId === 'a11y.keyboard')!;
    const focus = results.find((r) => r.checkId === 'a11y.focus-visible')!;
    expect(keyboard.status).toBe('pass');
    expect(String(keyboard.actual)).toMatch(/sampled \d+\/2/);
    expect(focus.status).toBe('pass');
    const content = keyboard.evidence[0].content as Record<string, unknown>;
    expect(content.visited).toBeGreaterThan(0);
    expect(content.trap).toBe(false);
  });

  it('reports focus-visible failures for elements with no outline and no box-shadow', async () => {
    const results = await run(`<!doctype html><html><head><style>
        button:focus { outline: none; box-shadow: none; }
      </style></head><body>
        <button>Invisible focus</button>
      </body></html>`);
    const focusFails = results.filter(
      (r) => r.checkId === 'a11y.focus-visible' && r.status === 'fail'
    );
    expect(focusFails.length).toBeGreaterThan(0);
    expect(String(focusFails[0].actual)).toMatch(/no outline\/box-shadow/);
  });

  it('marks focus-visible unknown and keyboard pass when there is nothing focusable', async () => {
    const results = await run('<!doctype html><html><body><p>text only</p></body></html>');
    const keyboard = results.find((r) => r.checkId === 'a11y.keyboard')!;
    const focus = results.find((r) => r.checkId === 'a11y.focus-visible')!;
    expect(keyboard.status).toBe('pass');
    expect(String(keyboard.actual)).toContain('0/0');
    expect(focus.status).toBe('unknown');
    expect(String(focus.actual)).toContain('no focused element');
  });

  it('skips tabindex="-1" when counting interactive elements', async () => {
    const results = await run(`<!doctype html><html><body>
      <div tabindex="-1">skip me</div>
    </body></html>`, false);
    const keyboard = results.find((r) => r.checkId === 'a11y.keyboard')!;
    expect((keyboard.evidence[0].content as Record<string, unknown>).interactiveCount).toBe(0);
  });

  it('emits both results with catalogue standard refs and severities', async () => {
    const results = await run('<!doctype html><html><body><button>Go</button></body></html>');
    expect(results).toHaveLength(2);
    for (const r of results) {
      expect(r.standardRef).toMatch(/wcag|WCAG/);
      expect(['blocker', 'major', 'minor']).toContain(r.severity);
    }
  });
});