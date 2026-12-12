import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startFixtureServer, type FixtureServer } from '../fixtures/serve.js';
import { runCommand } from '../../src/cli/commands/run.js';
import { reportCommand } from '../../src/cli/commands/report.js';
import { stateCommand } from '../../src/cli/commands/state.js';
import { checkCommand } from '../../src/cli/commands/check.js';
import { linksCommand } from '../../src/cli/commands/links.js';
import { preflightCommand } from '../../src/cli/commands/preflight.js';
import { designImportCommand } from '../../src/cli/commands/design-import.js';
import { figmaExtractCommand } from '../../src/cli/commands/figma-extract.js';
import { loadState } from '../../src/report/state-store.js';

let server: FixtureServer;
let outputRoot: string;
const sessionId = 'cli-session';

function sessionDir(): string {
  return path.join(outputRoot, 'output_uiux', 'sessions', sessionId);
}

beforeAll(async () => {
  server = await startFixtureServer();
  outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-cli-'));
  const code = await runCommand({
    previewUrl: server.url,
    pages: ['/home'],
    groups: ['typography', 'dom-w3c'],
    viewports: ['desktop'],
    maxPages: 1,
    maxGroupsPerPage: 2,
    maxContexts: 2,
    timeoutMs: 30000,
    outputDir: outputRoot,
    sessionId,
    noDesign: true
  });
  expect(code).toBe(0);
});

afterAll(async () => {
  await server.close();
  fs.rmSync(outputRoot, { recursive: true, force: true });
});

describe('report command', () => {
  it('writes report.md in markdown format', async () => {
    const code = await reportCommand({ session: sessionId, outputDir: outputRoot, format: 'markdown' });
    expect(code).toBe(0);
    expect(fs.readFileSync(path.join(sessionDir(), 'report.md'), 'utf8')).toMatch(/#/);
  });

  it('writes report.html by default', async () => {
    const code = await reportCommand({ session: sessionId, outputDir: outputRoot });
    expect(code).toBe(0);
    expect(fs.readFileSync(path.join(sessionDir(), 'report.html'), 'utf8')).toContain('<!doctype html>');
  });

  it('prints state as JSON and honours a language override', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      const code = await reportCommand({
        session: sessionId,
        outputDir: outputRoot,
        format: 'json',
        language: 'vi'
      });
      expect(code).toBe(0);
      const printed = JSON.parse(String(log.mock.calls[0][0]));
      expect(printed.session.id).toBe(sessionId);
      expect(printed.report.language).toBe('vi');
    } finally {
      log.mockRestore();
    }
  });
});

describe('state command', () => {
  it('prints a summary with findings count', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      const code = await stateCommand({ session: sessionId, outputDir: outputRoot });
      expect(code).toBe(0);
      expect(String(log.mock.calls.at(-1)?.[0])).toMatch(/^Findings: \d+$/);
    } finally {
      log.mockRestore();
    }
  });

  it('validates a healthy state against the contract', async () => {
    const code = await stateCommand({ session: sessionId, outputDir: outputRoot, validate: true });
    expect(code).toBe(0);
  });

  it('rejects a corrupted state with exit code 1', async () => {
    const dir = path.join(outputRoot, 'output_uiux', 'sessions', 'corrupt');
    fs.mkdirSync(dir, { recursive: true });
    const state = loadState(sessionId, outputRoot);
    (state as unknown as { findings: unknown }).findings = 'not-an-array';
    fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(state), 'utf8');

    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(await stateCommand({ session: 'corrupt', outputDir: outputRoot, validate: true })).toBe(1);
      expect(err).toHaveBeenCalled();
    } finally {
      err.mockRestore();
    }
  });
});

describe('check command', () => {
  it('runs one page in an existing session and merges findings', async () => {
    const before = loadState(sessionId, outputRoot).findings.length;
    const code = await checkCommand({
      session: sessionId,
      page: 'home',
      group: 'dom-w3c',
      outputDir: outputRoot
    });
    expect(code).toBe(0);
    const after = loadState(sessionId, outputRoot);
    expect(after.findings.length).toBeGreaterThanOrEqual(before);
    expect(after.session.pages.filter((p) => p.id === 'home')).toHaveLength(1);
  });
});

describe('links command', () => {
  it('requires an environment', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(await linksCommand({})).toBe(2);
      expect(String(err.mock.calls[0][0])).toMatch(/--environment/);
    } finally {
      err.mockRestore();
    }
  });
});

describe('design:import command', () => {
  it('requires --input', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(await designImportCommand({})).toBe(2);
    } finally {
      err.mockRestore();
    }
  });

  it('copies an existing design-context file unchanged', async () => {
    const input = path.join(outputRoot, 'design-context.json');
    const output = path.join(outputRoot, 'copied.json');
    fs.writeFileSync(input, JSON.stringify({ sections: { hero: { name: 'Hero' } } }), 'utf8');
    const code = await designImportCommand({ input, output });
    expect(code).toBe(0);
    expect(JSON.parse(fs.readFileSync(output, 'utf8'))).toEqual({
      sections: { hero: { name: 'Hero' } }
    });
  });

  it('rejects JSON that is neither a design context nor a Figma export', async () => {
    const input = path.join(outputRoot, 'unknown.json');
    fs.writeFileSync(input, JSON.stringify({ hello: 'world' }), 'utf8');
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(await designImportCommand({ input, output: path.join(outputRoot, 'out.json') })).toBe(2);
    } finally {
      err.mockRestore();
    }
  });
});

describe('figma:extract command', () => {
  it('requires --ref', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(await figmaExtractCommand({})).toBe(2);
    } finally {
      err.mockRestore();
    }
  });

  it('requires FIGMA_TOKEN', async () => {
    vi.stubEnv('FIGMA_TOKEN', '');
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(await figmaExtractCommand({ ref: 'https://figma.com/design/x/y?node-id=1-2' })).toBe(2);
    } finally {
      err.mockRestore();
      vi.unstubAllEnvs();
    }
  });
});

describe('preflight command', () => {
  it('writes preflight.json and exits 2 when inputs are missing', async () => {
    const themeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-theme-'));
    try {
      const code = await preflightCommand({ themeDir, page: 'home', outputDir: outputRoot, json: true });
      expect(code).toBe(2);
      const report = JSON.parse(
        fs.readFileSync(path.join(outputRoot, 'output_uiux', 'preflight.json'), 'utf8')
      );
      expect(report.ready).toBe(false);
      expect(report.page ?? report.pages[0].page).toBeDefined();
    } finally {
      fs.rmSync(themeDir, { recursive: true, force: true });
    }
  });

  it('fails fast on an unreadable design context', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(
        await preflightCommand({ themeDir: outputRoot, designContext: path.join(outputRoot, 'nope.json') })
      ).toBe(2);
    } finally {
      err.mockRestore();
    }
  });

  it('writes a design template when asked', async () => {
    const themeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-theme-'));
    const template = path.join(themeDir, 'design-template.json');
    try {
      const code = await preflightCommand({
        themeDir,
        page: 'home',
        previewUrl: server.url,
        designContext: writeDesignContext(),
        outputDir: outputRoot,
        writeDesignTemplate: template,
        json: true
      });
      expect([0, 2]).toContain(code);
      expect(fs.existsSync(template)).toBe(true);
    } finally {
      fs.rmSync(themeDir, { recursive: true, force: true });
    }
  });
});

function writeDesignContext(): string {
  const file = path.join(outputRoot, 'preflight-design.json');
  fs.writeFileSync(file, JSON.stringify({ sections: {} }), 'utf8');
  return file;
}