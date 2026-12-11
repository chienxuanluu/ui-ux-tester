import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { runPageChecks } from '../../src/checks/index.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('partial check-group failure', () => {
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

  it('a throwing group is reported not-run with a reason; other groups still complete (FR-009)', async () => {
    const catalogue = loadCatalogue();
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/home', { waitUntil: 'load' });

    // Make the spacing measurement blow up without touching the other groups.
    const originalEvaluate = page.evaluate.bind(page);
    (page as unknown as { evaluate: typeof page.evaluate }).evaluate = ((
      fn: unknown,
      arg?: unknown
    ) => {
      // Spacing's measurement is the one that inspects <main> (quotes vary after transform).
      if (typeof fn === 'function' && /querySelector\(["']main["']\)/.test(String(fn))) {
        throw new Error('injected spacing measurement failure');
      }
      return originalEvaluate(fn as never, arg as never);
    }) as typeof page.evaluate;

    const { results } = await runPageChecks(page, 'home', catalogue, {
      groups: ['typography', 'spacing', 'dom-w3c'],
      viewport,
      sessionId: 'group-failure'
    });

    const spacingResults = results.filter((r) => r.checkId.startsWith('spacing.'));
    expect(spacingResults.length).toBeGreaterThan(0);
    expect(spacingResults.every((r) => r.status === 'not_run')).toBe(true);
    expect(spacingResults.some((r) => /injected spacing measurement failure/.test(String(r.actual)))).toBe(true);

    expect(results.some((r) => r.checkId.startsWith('typography.'))).toBe(true);
    expect(results.some((r) => r.checkId.startsWith('dom-w3c.'))).toBe(true);
    await page.close();
  });
});
