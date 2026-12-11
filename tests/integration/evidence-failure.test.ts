import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { captureFindingEvidence } from '../../src/browser/evidence-capture.js';
import type { Finding } from '../../src/types/domain.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

function makeFinding(id: string, selector: string, title: string): Finding {
  return {
    id,
    title,
    actual: 'href=""',
    severity: 'major',
    category: 'dom-w3c',
    status: 'open',
    expected: 'non-empty href',
    standardRef: 'WCAG 2.4.4',
    location: { selector, viewport },
    evidence: [],
    history: []
  } as unknown as Finding;
}

describe('evidence capture failure', () => {
  let server: FixtureServer;
  let browser: Browser;
  let dir: string;

  beforeAll(async () => {
    server = await startFixtureServer();
    browser = await chromium.launch();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-evidence-fail-'));
  });
  afterAll(async () => {
    await browser.close();
    await server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('does not throw when the target element is gone, and marks the missing visual (FR-005)', async () => {
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/unstable', { waitUntil: 'load' });

    // Simulate the element detaching between check time and capture time.
    await page.evaluate(() => document.querySelector('.unstable-target')?.remove());

    const finding = makeFinding('F-unstable-dom-w3c-empty-href-abcdef12', '.unstable-target', 'Empty link');
    await expect(
      captureFindingEvidence(page, finding, { evidenceDir: dir, viewport })
    ).resolves.toBeUndefined();

    const marker = finding.evidence.find(
      (e) => (e.content as Record<string, unknown>)?.missingVisual === true
    );
    expect(marker).toBeDefined();
    await page.close();
  });

  it('a failed sibling capture never removes an earlier captured screenshot (FR-005, SC-003)', async () => {
    const page = await browser.newPage({ viewport });
    await page.goto(server.url + '/unstable', { waitUntil: 'load' });

    const stable = makeFinding('F-unstable-dom-w3c-empty-href-11111111', '.stable-issue', 'Low contrast');
    await captureFindingEvidence(page, stable, { evidenceDir: dir, viewport });
    const stableShots = stable.evidence.filter((e) => e.type === 'screenshot' && e.path);
    expect(stableShots.length).toBeGreaterThan(0);
    for (const shot of stableShots) expect(fs.existsSync(shot.path!)).toBe(true);

    await page.evaluate(() => document.querySelector('.unstable-target')?.remove());
    const unstable = makeFinding('F-unstable-dom-w3c-empty-href-22222222', '.unstable-target', 'Empty link');
    await captureFindingEvidence(page, unstable, { evidenceDir: dir, viewport });

    // The stable finding's files survive the failed sibling capture.
    for (const shot of stableShots) expect(fs.existsSync(shot.path!)).toBe(true);
    await page.close();
  });
});
