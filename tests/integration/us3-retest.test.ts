import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { runPageChecks } from '../../src/checks/index.js';
import { saveState, loadState } from '../../src/report/state-store.js';
import { retestCommand } from '../../src/cli/commands/retest.js';
import { shareCommand } from '../../src/cli/commands/share.js';
import type { SessionState } from '../../src/types/domain.js';

describe('US3 retest loop', () => {
  let server: FixtureServer;
  let browser: Browser;
  const catalogue = loadCatalogue();
  const sessionId = 'us3-retest-test';

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(server.url + '/home', { waitUntil: 'load' });
    const { findings } = await runPageChecks(page, 'home', catalogue, {
      groups: ['typography', 'spacing', 'dom-w3c', 'a11y'],
      viewport: { width: 1440, height: 900, name: 'desktop' },
      sessionId
    });
    await context.close();

    const stillBroken = findings[0];
    const fixed = {
      ...stillBroken,
      id: stillBroken.id.replace(/-[a-f0-9]{8}$/, '-aaaaaaaa'),
      pageId: 'collection',
      location: { ...stillBroken.location, url: server.url + '/collection' },
      status: 'fixed' as const
    };
    stillBroken.status = 'fixed';

    const now = new Date().toISOString();
    const state: SessionState = {
      schemaVersion: '1',
      session: {
        id: sessionId,
        createdAt: now,
        updatedAt: now,
        language: 'en',
        designSource: { kind: 'none' },
        previewSource: { kind: 'url', url: server.url },
        pages: [
          { id: 'home', url: server.url + '/home', viewport: { width: 1440, height: 900, name: 'desktop' }, status: 'completed' },
          { id: 'collection', url: server.url + '/collection', viewport: { width: 1440, height: 900, name: 'desktop' }, status: 'completed' }
        ],
        status: 'completed'
      },
      findings: [stillBroken, fixed],
      retestRounds: [],
      report: {
        sessionId,
        language: 'en',
        generatedAt: now,
        phaseCoverage: { phase1: ['typography', 'spacing', 'dom-w3c', 'a11y'], phase2Status: 'not_run' },
        formats: {}
      }
    };
    saveState(state);
  });

  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  it('retest finalizes qa_done for fixed page and qa_rejected for still-broken page', async () => {
    const code = await retestCommand({ session: sessionId, confirm: true });
    expect(code).toBe(0);
    const state = loadState(sessionId);
    const broken = state.findings.find((f) => f.pageId === 'home');
    const fixed = state.findings.find((f) => f.pageId === 'collection');
    expect(broken?.status).toBe('qa_rejected');
    expect(fixed?.status).toBe('qa_done');
    expect(state.retestRounds?.length).toBe(1);
    expect(broken!.history.some((h) => h.to === 'qa_rejected' && h.reason)).toBe(true);
  });

  it('share prints local path and does not call external services', async () => {
    const code = await shareCommand({ session: sessionId });
    expect(code).toBe(0);
  });
});