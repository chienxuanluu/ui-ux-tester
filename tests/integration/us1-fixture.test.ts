import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { loadCatalogue } from '../../src/standards/catalogue-loader.js';
import { runPageChecks } from '../../src/checks/index.js';
import { validateStateContract } from '../../src/report/schema.js';
import type { SessionState } from '../../src/types/domain.js';

describe('US1 fixture QA', () => {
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

  async function openPage(path: string): Promise<Page> {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(server.url + path, { waitUntil: 'load' });
    return page;
  }

  it('detects typography, spacing, DOM and a11y issues on home with evidence', async () => {
    const page = await openPage('/home');
    const { results, findings } = await runPageChecks(page, 'home', catalogue, {
      groups: ['typography', 'spacing', 'dom-w3c', 'a11y'],
      viewport: { width: 1440, height: 900, name: 'desktop' }
    });
    await page.close();

    expect(results.length).toBeGreaterThan(0);
    expect(findings.length).toBeGreaterThan(0);

    const checkIds = findings.map((f) => f.checkId);
    expect(checkIds.some((id) => id.startsWith('typography.'))).toBe(true);
    expect(checkIds.some((id) => id.startsWith('spacing.'))).toBe(true);
    expect(checkIds.some((id) => id.startsWith('dom-w3c.'))).toBe(true);
    expect(checkIds.some((id) => id.startsWith('a11y.'))).toBe(true);

    for (const f of findings) {
      expect(f.evidence.length).toBeGreaterThanOrEqual(1);
      expect(f.standardRef.length).toBeGreaterThan(0);
      expect(f.id).toMatch(/^F-home-[a-z0-9.-]+-[a-f0-9]{8}$/);
    }
  });

  it('clean collection page yields no fail findings (no false positives)', async () => {
    const page = await openPage('/collection');
    const { findings } = await runPageChecks(page, 'collection', catalogue, {
      groups: ['typography', 'spacing', 'dom-w3c', 'a11y'],
      viewport: { width: 1440, height: 900, name: 'desktop' }
    });
    await page.close();
    const failing = findings.filter((f) => f.severity !== 'minor' || f.category !== 'advisory');
    expect(failing.length).toBe(0);
  });

  it('produced findings can be embedded in a contract-valid state', async () => {
    const page = await openPage('/home');
    const { findings } = await runPageChecks(page, 'home', catalogue, {
      groups: ['typography', 'spacing', 'dom-w3c', 'a11y'],
      viewport: { width: 1440, height: 900, name: 'desktop' }
    });
    await page.close();

    const state: SessionState = {
      schemaVersion: '1',
      session: {
        id: 'us1-test',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        language: 'en',
        designSource: { kind: 'none' },
        previewSource: { kind: 'url', url: server.url + '/home' },
        pages: [],
        status: 'completed'
      },
      findings,
      retestRounds: [],
      report: {
        sessionId: 'us1-test',
        language: 'en',
        generatedAt: new Date().toISOString(),
        phaseCoverage: {
          phase1: ['typography', 'spacing', 'dom-w3c', 'a11y'],
          phase2Status: 'not_run'
        },
        formats: {}
      }
    };
    const result = validateStateContract(state);
    expect(result.valid).toBe(true);
  });
});