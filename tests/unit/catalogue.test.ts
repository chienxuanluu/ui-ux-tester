import { describe, it, expect } from 'vitest';
import { loadCatalogue, validateCatalogue } from '../../src/standards/catalogue-loader.js';

describe('check catalogue', () => {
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