import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCatalogue, validateCatalogue } from '../../src/standards/catalogue-loader.js';

describe('check catalogue', () => {
  it('resolves catalogue and schema from the plugin root, not the target cwd', () => {
    const previous = process.cwd();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-cwd-'));
    try {
      process.chdir(dir);
      expect(loadCatalogue().rules.length).toBeGreaterThan(0);
    } finally {
      process.chdir(previous);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('loads standards/catalogue.yaml with a version and Phase 1 rules', () => {
    const cat = loadCatalogue();
    expect(typeof cat.version).toBe('string');
    expect(cat.version.length).toBeGreaterThan(0);
    expect(cat.rules.length).toBeGreaterThan(0);
    const groups = new Set(cat.rules.map((r) => r.group));
    expect(groups.has('typography')).toBe(true);
    expect(groups.has('spacing')).toBe(true);
    expect(groups.has('dom-w3c')).toBe(true);
    expect(groups.has('a11y')).toBe(true);
  });

  it('every rule has standard_url and severity', () => {
    const cat = loadCatalogue();
    for (const rule of cat.rules) {
      expect(rule.standard_url.length).toBeGreaterThan(0);
      expect(['blocker', 'major', 'minor']).toContain(rule.severity);
    }
  });

  it('rejects an invalid catalogue (missing required rule fields)', () => {
    expect(() => validateCatalogue({ version: '1', rules: [{ id: 'bad' }] })).toThrow();
  });

  it('rejects a catalogue without version', () => {
    expect(() => validateCatalogue({ rules: [] })).toThrow();
  });
});