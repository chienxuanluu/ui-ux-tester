import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { captureFindingEvidence } from '../../src/browser/evidence-capture.js';
import type { Finding } from '../../src/types/domain.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('focused evidence capture', () => {
  let server: FixtureServer;
  let browser: Browser;
  let dir: string;

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-evidence-'));
  });

  afterAll(async () => {
    await browser.close();
    await server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('captures an element crop and an annotated context shot', async () => {
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/home', { waitUntil: 'load' });
    const finding = {
      id: 'F-home-test-12345678',
      title: 'Test finding',
      actual: 'href=""',
      location: { selector: 'a[href=""]', viewport }
    } as Finding;
    await captureFindingEvidence(page, finding, { evidenceDir: dir, viewport });
    const kinds = finding.evidence.map((e) => (e.content as Record<string, unknown>).kind);
    expect(kinds).toContain('element');
    expect(kinds).toContain('context');
    for (const e of finding.evidence) {
      expect(fs.existsSync(e.path!)).toBe(true);
    }
    await page.close();
  });
});