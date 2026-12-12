import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { runPageChecks } from '../../src/checks/index.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { parseActionPlan, type ActionPlan } from '../../src/config/action-plan.js';
import { createSessionState, addPageResult, setSessionStatus } from '../../src/orchestrator/session.js';
import { validateState } from '../../src/report/schema.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

const happyPlan: ActionPlan = parseActionPlan({
  version: 1,
  actions: [
    {
      id: 'quickview',
      page: '/actions',
      trigger: '[data-quickview]',
      expect: { visible: '#quickview-modal' },
      close: { key: 'Escape' },
      focusReturn: true
    },
    {
      id: 'variant-label',
      page: '/actions',
      trigger: '[data-size]',
      interaction: 'select',
      option: 'M',
      expect: { text: { selector: '[data-price]', matches: '\\$29\\.00' } }
    },
    {
      id: 'variant-value',
      page: '/actions',
      trigger: '[data-size]',
      interaction: 'select',
      option: '1003',
      by: 'value',
      expect: { text: { selector: '[data-price]', matches: '\\$39\\.00' } }
    },
    {
      id: 'add-to-cart',
      page: '/actions',
      trigger: '[data-add-to-cart]',
      expect: { visible: '#cart-drawer' },
      close: { click: '[data-close]' }
    },
    {
      id: 'menu',
      page: '/actions',
      trigger: '[data-menu]',
      expect: { visible: '#menu' },
      close: { key: 'Escape' }
    },
    {
      id: 'late-trigger',
      page: '/actions',
      trigger: '[data-late]',
      expect: { visible: '#late-panel', timeoutMs: 4000 }
    }
  ]
});

describe('actions failure modes', () => {
  let server: FixtureServer;
  let browser: Browser;
  let evidenceDir: string;
  const catalogue = loadCatalogue();

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
    evidenceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-actions-broken-'));
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
    fs.rmSync(evidenceDir, { recursive: true, force: true });
  });

  async function run(actions: unknown[], groups: string[] = ['actions']) {
    const plan = parseActionPlan({ version: 1, actions });
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/actions-broken', { waitUntil: 'load' });
    const out = await runPageChecks(page, 'broken', catalogue, {
      groups: groups as never,
      viewport,
      sessionId: 'actions-broken',
      actions: plan,
      pagePath: '/actions-broken',
      evidenceDir
    });
    await page.close();
    return out;
  }

  it('reports a missing trigger instead of passing silently', async () => {
    const { results, findings } = await run([
      {
        id: 'gone',
        page: '/actions-broken',
        trigger: '[data-never]',
        expect: { visible: '#never-opens', timeoutMs: 400 }
      }
    ]);
    const fail = results.find((r) => r.checkId === 'actions.trigger-missing');
    expect(fail?.status).toBe('fail');
    expect(String(fail?.actual)).toMatch(/not found/);
    expect(findings).toHaveLength(1);
    expect(findings[0].evidence.length).toBeGreaterThanOrEqual(2);
  });

  it('treats hidden and disabled triggers as failures with the specific reason', async () => {
    const { results } = await run([
      {
        id: 'hidden',
        page: '/actions-broken',
        trigger: '[data-hidden]',
        expect: { visible: '#never-opens', timeoutMs: 400 }
      },
      {
        id: 'disabled',
        page: '/actions-broken',
        trigger: '[data-disabled]',
        expect: { visible: '#never-opens', timeoutMs: 400 }
      }
    ]);
    const byId = (id: string) => results.find((r) => r.id.includes(id));
    expect(String(byId('hidden')?.actual)).toMatch(/not visible/);
    expect(String(byId('disabled')?.actual)).toMatch(/disabled/);
    expect(results.filter((r) => r.checkId === 'actions.trigger-missing' && r.status === 'fail')).toHaveLength(2);
  });

  it('reports no-effect with elapsed time when the click changes nothing', async () => {
    const { results } = await run([
      {
        id: 'dead-click',
        page: '/actions-broken',
        trigger: '[data-broken-quickview]',
        expect: { visible: '#never-opens', timeoutMs: 400 }
      }
    ]);
    const fail = results.find((r) => r.checkId === 'actions.no-effect');
    expect(fail?.status).toBe('fail');
    expect(String(fail?.actual)).toMatch(/not observed after \d+ms/);
    expect((fail?.evidence[0]?.content as Record<string, unknown>)?.actionId).toBe('dead-click');
  });

  it('reports close-failed with an after screenshot that still shows the drawer', async () => {
    const { results } = await run([
      {
        id: 'stuck-drawer',
        page: '/actions-broken',
        trigger: '[data-broken-drawer]',
        expect: { visible: '#stuck-drawer', timeoutMs: 400 },
        close: { click: '[data-broken-close]' }
      }
    ]);
    expect(results.find((r) => r.checkId === 'actions.no-effect')?.status).toBe('pass');
    const fail = results.find((r) => r.checkId === 'actions.close-failed');
    expect(fail?.status).toBe('fail');
    expect(String(fail?.actual)).toMatch(/still visible/i);
    const after = path.join(evidenceDir, 'broken-action-stuck-drawer-after.jpg');
    expect(fs.existsSync(after)).toBe(true);
  });

  it('reports focus not returned as a minor finding', async () => {
    const { results, findings } = await run([
      {
        id: 'focusless',
        page: '/actions-broken',
        trigger: '[data-focusless]',
        expect: { visible: '#focusless-modal', timeoutMs: 400 },
        close: { key: 'Escape' },
        focusReturn: true
      }
    ]);
    expect(results.find((r) => r.checkId === 'actions.close-failed')?.status).toBe('pass');
    const fail = results.find((r) => r.checkId === 'actions.focus-return');
    expect(fail?.status).toBe('fail');
    expect(fail?.severity).toBe('minor');
    expect(findings.find((f) => f.checkId === 'actions.focus-return')).toBeDefined();
  });

  it('records a throwing interaction as not_run without failing the page', async () => {
    const { results, findings } = await run([
      {
        id: 'thrower',
        page: '/actions-broken',
        trigger: '[data-broken-size]',
        interaction: 'select',
        option: 'XXL',
        expect: { visible: '#never-opens', timeoutMs: 400 }
      }
    ]);
    const notRun = results.find((r) => r.checkId === 'actions.no-effect');
    expect(notRun?.status).toBe('not_run');
    expect(String(notRun?.actual)).toMatch(/interaction errored/);
    expect(findings.find((f) => f.checkId === 'actions.no-effect')).toBeUndefined();
  });

  it('does not affect other groups running on the same page', async () => {
    const { results } = await run(
      [
        {
          id: 'dead-click',
          page: '/actions-broken',
          trigger: '[data-broken-quickview]',
          expect: { visible: '#never-opens', timeoutMs: 400 }
        }
      ],
      ['typography', 'dom-w3c', 'actions']
    );
    expect(results.some((r) => r.checkId.startsWith('typography.'))).toBe(true);
    expect(results.some((r) => r.checkId.startsWith('dom-w3c.'))).toBe(true);
    expect(results.some((r) => r.checkId === 'actions.no-effect' && r.status === 'fail')).toBe(true);
  });
});

describe('actions happy path', () => {
  let server: FixtureServer;
  let browser: Browser;
  let evidenceDir: string;
  const catalogue = loadCatalogue();

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
    evidenceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-actions-'));
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
    fs.rmSync(evidenceDir, { recursive: true, force: true });
  });

  it('passes every declared action with before/after evidence', async () => {
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/actions', { waitUntil: 'load' });
    const { results, findings } = await runPageChecks(page, 'actions', catalogue, {
      groups: ['actions'],
      viewport,
      sessionId: 'actions-happy',
      actions: happyPlan,
      pagePath: '/actions',
      evidenceDir
    });
    await page.close();

    expect(findings).toHaveLength(0);
    const failing = results.filter((r) => r.status !== 'pass');
    expect(failing).toEqual([]);

    // trigger + effect for every action, close for the three with close steps.
    const byRule = (id: string) => results.filter((r) => r.checkId === id);
    expect(byRule('actions.trigger-missing')).toHaveLength(6);
    expect(byRule('actions.no-effect')).toHaveLength(6);
    expect(byRule('actions.close-failed')).toHaveLength(3);
    expect(byRule('actions.focus-return')).toHaveLength(1);

    for (const action of ['quickview', 'variant-label', 'variant-value', 'add-to-cart', 'menu', 'late-trigger']) {
      for (const label of ['before', 'after']) {
        const file = path.join(evidenceDir, `actions-action-${action}-${label}.jpg`);
        expect(fs.existsSync(file)).toBe(true);
      }
    }
  });

  it('produces a schema-valid session with action plan metadata', async () => {
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/actions', { waitUntil: 'load' });
    const { results, findings } = await runPageChecks(page, 'actions', catalogue, {
      groups: ['actions'],
      viewport,
      sessionId: 'actions-session',
      actions: happyPlan,
      pagePath: '/actions',
      evidenceDir
    });
    await page.close();

    const state = createSessionState(
      { pages: ['/actions'], maxPages: 1, maxGroupsPerPage: 2, maxContexts: 2, language: 'en' } as never,
      server.url
    );
    state.session.actionPlan = { path: 'actions.json', actionCount: happyPlan.actions.length };
    state.report.phaseCoverage.phase1 = ['typography', 'spacing', 'dom-w3c', 'a11y', 'actions'];
    addPageResult(
      state,
      {
        id: 'actions',
        url: server.url + '/actions',
        viewport,
        status: 'completed',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString()
      },
      results,
      findings
    );
    setSessionStatus(state, 'completed');

    expect(() => validateState(state)).not.toThrow();
  });

  it('skips actions declared for other pages', async () => {
    const plan = parseActionPlan({
      version: 1,
      actions: [
        {
          id: 'other-page',
          page: '/collection',
          trigger: '[data-quickview]',
          expect: { visible: '#quickview-modal' }
        }
      ]
    });
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/actions', { waitUntil: 'load' });
    const { results } = await runPageChecks(page, 'actions', catalogue, {
      groups: ['actions'],
      viewport,
      sessionId: 'actions-other',
      actions: plan,
      pagePath: '/actions',
      evidenceDir
    });
    await page.close();
    expect(results.filter((r) => r.checkId.startsWith('actions.'))).toHaveLength(0);
  });
});