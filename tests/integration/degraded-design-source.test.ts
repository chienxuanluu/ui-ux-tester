import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { runCommand } from '../../src/cli/commands/run.js';
import { loadState } from '../../src/report/state-store.js';

let server: FixtureServer;
let outputRoot: string;

function baseOpts(sessionId: string): Record<string, unknown> {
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
  outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-degraded-design-'));
});

afterAll(async () => {
  await server.close();
  fs.rmSync(outputRoot, { recursive: true, force: true });
});

describe('degraded design source', () => {
  it('records an unreachable figma ref as a fallback with the ref kept, never as "none" (FR-002)', async () => {
    const ref = 'https://figma.com/design/abc123/Theme?node-id=1-2';
    const code = await runCommand({ ...baseOpts('design-fallback'), figmaRef: ref });
    expect(code).toBe(0);

    const state = loadState('design-fallback', outputRoot);
    expect(state.session.designSource.kind).not.toBe('none');
    expect(state.session.designSource.ref).toBe(ref);
    expect(state.session.designSource.fallbackUsed).toBe(true);

    // Fallback design values are empty, so no parity finding may be fabricated.
    expect(state.findings.filter((f) => f.category === 'design')).toHaveLength(0);
    // Standards checks still ran.
    expect(state.session.pages[0].status).toBe('completed');
  });

  it('refuses to run with no design source and no opt-out (FR-003)', async () => {
    const code = await runCommand(baseOpts('design-missing'));
    expect(code).toBe(2);
    expect(fs.existsSync(path.join(outputRoot, 'session-design-missing'))).toBe(false);
  });

  it('labels the session as standards-only when --no-design is explicit (FR-004)', async () => {
    const code = await runCommand({ ...baseOpts('design-none'), noDesign: true });
    expect(code).toBe(0);

    const state = loadState('design-none', outputRoot);
    expect(state.session.designSource.kind).toBe('none');
    const md = fs.readFileSync(
      path.join(outputRoot, 'output_uiux', 'sessions', 'design-none', 'report.md'),
      'utf8'
    );
    expect(md).toMatch(/design parity/i);
  });

  it('fails clearly on a malformed design-context file instead of writing a half-true session (FR-002)', async () => {
    const bad = path.join(outputRoot, 'bad-design.json');
    fs.writeFileSync(bad, '{ not json', 'utf8');
    await expect(runCommand({ ...baseOpts('design-bad'), designContext: bad })).rejects.toThrow();
    expect(
      fs.existsSync(path.join(outputRoot, 'output_uiux', 'sessions', 'design-bad', 'state.json'))
    ).toBe(false);
  });
});
