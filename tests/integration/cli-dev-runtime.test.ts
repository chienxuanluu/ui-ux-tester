import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execa } from 'execa';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';

let server: FixtureServer;
let outputRoot: string;
const tsx = path.join(process.cwd(), 'node_modules', '.bin', 'tsx');

beforeAll(async () => {
  server = await startFixtureServer();
  outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-dev-runtime-'));
});
afterAll(async () => {
  await server.close();
  fs.rmSync(outputRoot, { recursive: true, force: true });
});

describe('CLI under the tsx dev runtime', () => {
  it('runs a full page through `tsx src/cli/index.ts` and writes a valid state', async () => {
    const result = await execa(
      tsx,
      [
        'src/cli/index.ts',
        'run',
        '--preview-url',
        server.url,
        '--pages',
        '/home',
        '--groups',
        'dom-w3c',
        '--no-design',
        '--output-dir',
        outputRoot,
        '--session-id',
        'dev-runtime'
      ],
      { reject: false, timeout: 90000 }
    );

    expect(result.exitCode).toBe(0);
    const statePath = path.join(
      outputRoot,
      'output_uiux',
      'sessions',
      'dev-runtime',
      'state.json'
    );
    expect(fs.existsSync(statePath)).toBe(true);

    // dom-w3c must actually have run: the tsx transform used to break
    // page.evaluate via an undefined __name helper, leaving the group not-run.
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    const results = state.session.pages[0].checkResults as Array<{ checkId: string; status: string }>;
    const domResults = results.filter((r) => r.checkId.startsWith('dom-w3c.'));
    expect(domResults.length).toBeGreaterThan(0);
    expect(domResults.some((r) => r.status !== 'not_run')).toBe(true);
  });

  it('exposes --help without crashing', async () => {
    const result = await execa(tsx, ['src/cli/index.ts', '--help'], {
      reject: false,
      timeout: 60000
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('uiux-test');
  });
});