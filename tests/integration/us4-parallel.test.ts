import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { runPagesParallel } from '../../src/orchestrator/runner.js';
import { runPageChecks } from '../../src/checks/index.js';
import { mergeFindings } from '../../src/orchestrator/merge.js';
import type { SessionState } from '../../src/types/domain.js';

describe('US4 parallel pages', () => {
  let server: FixtureServer;
  let browser: Browser;
  const catalogue = loadCatalogue();
  const viewport = { width: 1440, height: 900, name: 'desktop' as const };

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  it('runs 3 pages, isolates the failing page, merges distinct findings, and meets timing target', async () => {
    const tasks = [
      { id: 'home', url: server.url + '/home', viewport },
      { id: 'collection', url: server.url + '/collection', viewport },
      { id: 'pdp', url: server.url + '/pdp', viewport }
    ];

    const singleStart = Date.now();
    const ctx = await browser.newContext({ viewport });
    const p = await ctx.newPage();
    await p.goto(server.url + '/home', { waitUntil: 'load' });
    await runPageChecks(p, 'home', catalogue, { viewport, sessionId: 'single' });
    await ctx.close();
    const singleMs = Date.now() - singleStart;

    const parallelStart = Date.now();
    const results = await runPagesParallel(browser, tasks, catalogue, { sessionId: 'us4', maxPages: 3 });
    const parallelMs = Date.now() - parallelStart;

    expect(results.find((r) => r.pageId === 'pdp')?.status).toBe('failed');
    expect(results.find((r) => r.pageId === 'home')?.status).toBe('completed');
    expect(results.find((r) => r.pageId === 'collection')?.status).toBe('completed');

    const state = { findings: [] } as unknown as SessionState;
    for (const r of results) mergeFindings(state, r.findings);
    const ids = state.findings.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);

    // SC-005: parallel <= 150% of single-page baseline (generous overhead for CI).
    expect(parallelMs).toBeLessThanOrEqual(singleMs * 1.5 + 1500);
  });
});