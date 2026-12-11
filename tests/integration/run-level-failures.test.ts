import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { runPagesParallel } from '../../src/orchestrator/runner.js';
import { buildPageTasks } from '../../src/cli/commands/run.js';
import { createSessionState, addPageResult, setSessionStatus } from '../../src/orchestrator/session.js';
import { renderHtml } from '../../src/report/render-html.js';
import { renderMarkdown } from '../../src/report/render-md.js';
import { validateState } from '../../src/report/schema.js';
import type { Page, SessionState, Viewport } from '../../src/types/domain.js';

const viewports: Viewport[] = [{ width: 1440, height: 900, name: 'desktop' }];

function newState(): SessionState {
  return createSessionState(
    { pages: ['/'], maxPages: 3, maxGroupsPerPage: 2, maxContexts: 6, language: 'en' } as never,
    'fixture'
  );
}

/** Mirrors the run command's composition: build tasks, run, record, render. */
async function runLikeCommand(
  browser: Browser,
  serverUrl: string,
  pagePaths: string[],
  catalogue: ReturnType<typeof loadCatalogue>,
  timeoutMs?: number
): Promise<SessionState> {
  const state = newState();
  setSessionStatus(state, 'running');
  const tasks = buildPageTasks(pagePaths, viewports, serverUrl);
  const results = await runPagesParallel(
    browser,
    tasks.map((t) => ({ id: t.pageId, url: t.url, viewport: t.viewport })),
    catalogue,
    { sessionId: state.session.id, maxPages: 3, timeoutMs }
  );
  let failed = false;
  for (const result of results) {
    const pageMeta: Page = {
      id: result.pageId,
      url: result.url,
      viewport: viewports[0],
      status: result.status,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString()
    };
    if (result.status === 'failed') failed = true;
    addPageResult(state, pageMeta, [], result.findings);
  }
  setSessionStatus(state, failed ? 'failed' : 'completed');
  return state;
}

describe('run-level failure handling', () => {
  let server: FixtureServer;
  let browser: Browser;
  const catalogue = loadCatalogue();

  beforeAll(async () => {
    server = await startFixtureServer({ slowDelayMs: 3000 });
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  it('alias paths yield one entry per (page, viewport) with no duplicate findings (FR-007)', async () => {
    const state = await runLikeCommand(browser, server.url, ['/', '/home'], catalogue);
    const keys = state.session.pages.map((p) => `${p.id}|${p.viewport.name}`);
    expect(keys.length).toBe(1);
    expect(new Set(keys).size).toBe(keys.length);
    const titles = state.findings.map((f) => f.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(state.session.status).toBe('completed');
  });

  it('a failing page is recorded once and other pages keep full results (FR-006)', async () => {
    const state = await runLikeCommand(browser, server.url, ['/', '/pdp'], catalogue);
    const home = state.session.pages.filter((p) => p.id === 'home');
    const pdp = state.session.pages.filter((p) => p.id === 'pdp');
    expect(home.length).toBe(1);
    expect(pdp.length).toBe(1);
    expect(home[0].status).toBe('completed');
    expect(pdp[0].status).toBe('failed');
    expect(state.session.status).toBe('failed');
    expect(state.findings.length).toBeGreaterThan(0);
  });

  it('a navigation timeout is recorded as a failed page, not a hang (FR-006)', async () => {
    const state = await runLikeCommand(browser, server.url, ['/slow'], catalogue, 300);
    expect(state.session.pages.length).toBe(1);
    expect(state.session.pages[0].status).toBe('failed');
    expect(state.session.status).toBe('failed');
  });

  it('all pages failing still produces a valid report listing each once (FR-008, FR-011)', async () => {
    const state = await runLikeCommand(browser, server.url, ['/pdp', '/missing'], catalogue);
    expect(state.session.pages.every((p) => p.status === 'failed')).toBe(true);
    expect(state.session.pages.length).toBe(2);
    const html = renderHtml(state);
    const md = renderMarkdown(state);
    expect(html).toContain('pdp');
    expect(html).toContain('missing');
    expect(md).toContain('pdp');
    expect(md).toContain('missing');
    expect(() => validateState(state)).not.toThrow();
  });
});
