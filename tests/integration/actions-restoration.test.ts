import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { runPageChecks } from '../../src/checks/index.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { parseActionPlan } from '../../src/config/action-plan.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('action state restoration', () => {
  let server: FixtureServer;
  let browser: Browser;
  let evidenceDir: string;
  const catalogue = loadCatalogue();

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
    evidenceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-actions-restore-'));
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
    fs.rmSync(evidenceDir, { recursive: true, force: true });
  });

  async function runOn(htmlPath: string, actions: unknown[]) {
    const plan = parseActionPlan({ version: 1, actions });
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + htmlPath, { waitUntil: 'load' });
    const out = await runPageChecks(page, 'restore', catalogue, {
      groups: ['actions'],
      viewport,
      sessionId: 'actions-restore',
      actions: plan,
      pagePath: htmlPath,
      evidenceDir
    });
    return { page, ...out };
  }

  it('reloads after a failing close so later checks see the clean page', async () => {
    const { page } = await runOn('/actions-broken', [
      {
        id: 'stuck',
        page: '/actions-broken',
        trigger: '[data-broken-drawer]',
        expect: { visible: '#stuck-drawer', timeoutMs: 400 },
        close: { click: '[data-broken-close]' }
      },
      {
        id: 'after-stuck',
        page: '/actions-broken',
        trigger: '[data-broken-quickview]',
        expect: { visible: '#never-opens', timeoutMs: 400 }
      }
    ]);

    // The stuck drawer from the first action is gone after restoration.
    expect(await page.locator('#stuck-drawer').isVisible()).toBe(false);
    // The second action started from the clean page and could resolve its trigger.
    const html = await page.content();
    expect(html).toContain('data-broken-quickview');
    await page.close();
  });

  it('returns to the pre-action URL when the action changes it', async () => {
    const { page } = await runOn('/actions', [
      {
        id: 'navigates',
        page: '/actions',
        trigger: '[data-navigate]',
        expect: { visible: '#nav-panel', timeoutMs: 400 }
      }
    ]);
    expect(page.url()).toBe(server.url + '/actions');
    expect(await page.locator('#nav-panel').isVisible()).toBe(false);
    await page.close();
  });

  it('records restoreFailed when the reload cannot complete', async () => {
    const plan = parseActionPlan({
      version: 1,
      actions: [
        {
          id: 'blocked-restore',
          page: '/actions',
          trigger: '[data-quickview]',
          expect: { visible: '#quickview-modal', timeoutMs: 400 },
          close: { key: 'Escape' }
        }
      ]
    });
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/actions', { waitUntil: 'load' });
    await page.route(server.url + '/actions', (route) => route.abort('failed'));

    const { results } = await runPageChecks(page, 'restore', catalogue, {
      groups: ['actions'],
      viewport,
      sessionId: 'actions-restore-fail',
      actions: plan,
      pagePath: '/actions',
      evidenceDir
    });
    await page.close();

    const flagged = results.some((r) =>
      r.evidence.some(
        (e) => (e.content as Record<string, unknown> | undefined)?.restoreFailed === true
      )
    );
    expect(flagged).toBe(true);
  });

  it('leaves no overlay visible after a mixed plan', async () => {
    const { page } = await runOn('/actions', [
      {
        id: 'drawer',
        page: '/actions',
        trigger: '[data-add-to-cart]',
        expect: { visible: '#cart-drawer', timeoutMs: 400 },
        close: { click: '[data-close]' }
      },
      {
        id: 'menu-stuck-open',
        page: '/actions',
        trigger: '[data-menu]',
        expect: { visible: '#menu', timeoutMs: 400 }
      }
    ]);
    expect(await page.locator('#cart-drawer').isVisible()).toBe(false);
    expect(await page.locator('#menu').isVisible()).toBe(false);
    await page.close();
  });
});