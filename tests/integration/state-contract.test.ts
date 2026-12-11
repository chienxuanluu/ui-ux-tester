import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { runCommand } from '../../src/cli/commands/run.js';
import { runPageChecks } from '../../src/checks/index.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { loadState } from '../../src/report/state-store.js';
import { validateState, validateStateContract } from '../../src/report/schema.js';
import { createSessionState, addPageResult, setSessionStatus } from '../../src/orchestrator/session.js';

let server: FixtureServer;
let browser: Browser;
let outputRoot: string;

function opts(sessionId: string): Record<string, unknown> {
  return {
    previewUrl: server.url,
    pages: ['/home'],
    groups: ['typography', 'dom-w3c'],
    viewports: ['desktop'],
    language: 'en',
    maxPages: 1,
    maxGroupsPerPage: 2,
    maxContexts: 2,
    timeoutMs: 30000,
    outputDir: outputRoot,
    sessionId
  };
}

beforeAll(async () => {
  server = await startFixtureServer();
  browser = await chromium.launch();
  outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-state-contract-'));
});

afterAll(async () => {
  await browser.close();
  await server.close();
  fs.rmSync(outputRoot, { recursive: true, force: true });
});

describe('state contract under degraded conditions', () => {
  it('all-pages-failed session is schema-valid (FR-008, FR-011)', async () => {
    const code = await runCommand({ ...opts('contract-all-fail'), pages: ['/pdp'], noDesign: true });
    expect(code).toBe(3);
    const state = loadState('contract-all-fail', outputRoot);
    expect(() => validateState(state)).not.toThrow();
    expect(validateStateContract(state).valid).toBe(true);
  });

  it('standards-only session is schema-valid and labels the missing design (FR-004, FR-011)', async () => {
    await runCommand({ ...opts('contract-no-design'), noDesign: true });
    const state = loadState('contract-no-design', outputRoot);
    expect(state.session.designSource.kind).toBe('none');
    expect(validateState(state).session.designSource.kind).toBe('none');
    expect(validateStateContract(state).valid).toBe(true);
  });

  it('figma-fallback session keeps the ref and stays schema-valid (FR-002, FR-011)', async () => {
    await runCommand({
      ...opts('contract-fallback'),
      figmaRef: 'https://figma.com/design/xyz/Theme?node-id=9-9'
    });
    const state = loadState('contract-fallback', outputRoot);
    expect(state.session.designSource.ref).toBe('https://figma.com/design/xyz/Theme?node-id=9-9');
    expect(state.session.designSource.fallbackUsed).toBe(true);
    expect(validateStateContract(state).valid).toBe(true);
  });

  it('group-failure results (not_run with reason) are schema-valid in the session (FR-009, FR-011)', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(server.url + '/home', { waitUntil: 'load' });
    const originalEvaluate = page.evaluate.bind(page);
    (page as unknown as { evaluate: typeof page.evaluate }).evaluate = ((
      fn: unknown,
      arg?: unknown
    ) => {
      if (typeof fn === 'function' && /querySelector\(["']main["']\)/.test(String(fn))) {
        throw new Error('injected spacing measurement failure');
      }
      return originalEvaluate(fn as never, arg as never);
    }) as typeof page.evaluate;

    const { results, findings } = await runPageChecks(page, 'home', loadCatalogue(), {
      groups: ['typography', 'spacing'],
      viewport: { width: 1440, height: 900, name: 'desktop' },
      sessionId: 'contract-group'
    });
    await page.close();

    const state = createSessionState(
      { pages: ['/home'], maxPages: 1, maxGroupsPerPage: 2, maxContexts: 2, language: 'en' } as never,
      server.url
    );
    addPageResult(
      state,
      {
        id: 'home',
        url: server.url + '/home',
        viewport: { width: 1440, height: 900, name: 'desktop' },
        status: 'completed',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString()
      },
      results,
      findings
    );
    setSessionStatus(state, 'completed');

    expect(results.some((r) => r.status === 'not_run' && /errored/.test(String(r.actual)))).toBe(true);
    expect(() => validateState(state)).not.toThrow();
    expect(validateStateContract(state).valid).toBe(true);
  });
});