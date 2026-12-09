import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { runPageChecks } from '../../src/checks/index.js';
import type { DesignContext } from '../../src/design/compare.js';

describe('US2 design parity', () => {
  let server: FixtureServer;
  let browser: Browser;
  const catalogue = loadCatalogue();

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  it('reports design mismatch with expected vs actual (manual fallback)', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(server.url + '/home', { waitUntil: 'load' });
    const design: DesignContext = {
      source: 'manual',
      values: { 'spacing.container-padding': '16px', 'typography.body-size': '18px' },
      fallbackUsed: true,
      needsReview: true
    };
    const { findings } = await runPageChecks(page, 'home', catalogue, {
      groups: ['typography', 'spacing'],
      viewport: { width: 1440, height: 900, name: 'desktop' },
      design
    });
    await context.close();

    const spacing = findings.find((f) => f.checkId === 'spacing.container-padding');
    expect(spacing).toBeDefined();
    expect(spacing!.expected).toBe('16px');
    expect(spacing!.actual).toBe('0px');
    expect(spacing!.category).toBe('spacing');
    expect(spacing!.severity).toBe('major');

    const typo = findings.find((f) => f.checkId === 'typography.body-size');
    expect(typo).toBeDefined();
    expect(typo!.expected).toBe('18px');
    expect(typo!.actual).toBe('12px');
  });
});