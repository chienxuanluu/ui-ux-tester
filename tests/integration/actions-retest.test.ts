import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { runCommand } from '../../src/cli/commands/run.js';
import { retestCommand } from '../../src/cli/commands/retest.js';
import { loadState } from '../../src/report/state-store.js';

let server: FixtureServer;
let outputRoot: string;
let failedPlanPath: string;
let fixedPlanPath: string;

const failedPlan = {
  version: 1,
  actions: [
    {
      id: 'drawer',
      page: '/actions-broken',
      trigger: '[data-broken-drawer]',
      expect: { visible: '#nope', timeoutMs: 400 }
    }
  ]
};

const fixedPlan = {
  version: 1,
  actions: [
    {
      id: 'drawer',
      page: '/actions-broken',
      trigger: '[data-broken-drawer]',
      expect: { visible: '#stuck-drawer', timeoutMs: 400 }
    }
  ]
};

async function makeSession(sessionId: string): Promise<void> {
  const code = await runCommand({
    previewUrl: server.url,
    pages: ['/actions-broken'],
    groups: ['typography'],
    viewports: ['desktop'],
    maxPages: 1,
    maxGroupsPerPage: 2,
    maxContexts: 2,
    timeoutMs: 30000,
    outputDir: outputRoot,
    sessionId,
    noDesign: true,
    actions: failedPlanPath
  });
  expect(code).toBe(0);
}

function actionFinding(sessionId: string) {
  const state = loadState(sessionId, outputRoot);
  const finding = state.findings.find((f) => f.checkId === 'actions.no-effect');
  expect(finding).toBeDefined();
  return finding!;
}

beforeAll(async () => {
  server = await startFixtureServer();
  outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-actions-retest-'));
  failedPlanPath = path.join(outputRoot, 'plan-failing.json');
  fixedPlanPath = path.join(outputRoot, 'plan-fixed.json');
  fs.writeFileSync(failedPlanPath, JSON.stringify(failedPlan), 'utf8');
  fs.writeFileSync(fixedPlanPath, JSON.stringify(fixedPlan), 'utf8');
});

afterAll(async () => {
  await server.close();
  fs.rmSync(outputRoot, { recursive: true, force: true });
});

describe('retesting action findings', () => {
  it('refuses without a plan instead of recording a false pass', async () => {
    await makeSession('retest-refuse');
    const finding = actionFinding('retest-refuse');

    // The recorded plan path is moved away: no plan is available.
    const hidden = failedPlanPath + '.hidden';
    fs.renameSync(failedPlanPath, hidden);
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const code = await retestCommand({
        session: 'retest-refuse',
        findings: finding.id,
        outputDir: outputRoot
      });
      expect(code).toBe(2);
      expect(err).toHaveBeenCalled();
    } finally {
      err.mockRestore();
      fs.renameSync(hidden, failedPlanPath);
    }

    const after = loadState('retest-refuse', outputRoot);
    const unchanged = after.findings.find((f) => f.id === finding.id)!;
    expect(unchanged.status).toBe('open');
    expect(after.retestRounds ?? []).toHaveLength(0);
  });

  it('marks the finding rejected when the action still fails', async () => {
    await makeSession('retest-reject');
    const finding = actionFinding('retest-reject');

    const code = await retestCommand({
      session: 'retest-reject',
      findings: finding.id,
      outputDir: outputRoot,
      actions: failedPlanPath
    });
    expect(code).toBe(0);
    const after = loadState('retest-reject', outputRoot);
    expect(after.findings.find((f) => f.id === finding.id)?.status).toBe('qa_rejected');
    expect(after.retestRounds).toHaveLength(1);
  });

  it('marks the finding done when the declared behavior now works', async () => {
    await makeSession('retest-done');
    const finding = actionFinding('retest-done');

    const code = await retestCommand({
      session: 'retest-done',
      findings: finding.id,
      outputDir: outputRoot,
      actions: fixedPlanPath
    });
    expect(code).toBe(0);
    const after = loadState('retest-done', outputRoot);
    const result = after.findings.find((f) => f.id === finding.id)!;
    expect(result.status).toBe('qa_done');
    expect(result.history.at(-1)?.evidence?.length ?? 0).toBeGreaterThan(0);
  });
});