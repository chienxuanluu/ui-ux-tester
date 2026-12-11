import { describe, it, expect } from 'vitest';
import { severityFor } from '../../src/design/parity.js';

describe('severityFor(property, delta)', () => {
  it('typography properties within 1px are minor (inclusive)', () => {
    expect(severityFor('fontSize', 0.8)).toBe('minor');
    expect(severityFor('letterSpacing', 0.8)).toBe('minor');
    expect(severityFor('lineHeight', 1)).toBe('minor');
    expect(severityFor('fontSize', -0.99)).toBe('minor');
  });

  it('typography/padding beyond 1px are major', () => {
    expect(severityFor('fontSize', 1.1)).toBe('major');
    expect(severityFor('letterSpacing', -1.5)).toBe('major');
    expect(severityFor('paddingTop', 1.1)).toBe('major');
  });

  it('padding within 1px is minor', () => {
    expect(severityFor('paddingTop', 1)).toBe('minor');
    expect(severityFor('paddingBottom', 0.5)).toBe('minor');
  });

  it('margin/gap/spacingAfter within 2px are minor (inclusive)', () => {
    expect(severityFor('marginTop', 2)).toBe('minor');
    expect(severityFor('gap', 2)).toBe('minor');
    expect(severityFor('spacingAfter', 2)).toBe('minor');
    expect(severityFor('marginBottom', 1.5)).toBe('minor');
  });

  it('margin/gap beyond 2px are major', () => {
    expect(severityFor('marginTop', 2.1)).toBe('major');
    expect(severityFor('gap', 3)).toBe('major');
    expect(severityFor('spacingAfter', 5)).toBe('major');
  });

  it('keeps current behavior when delta is undefined or property untracked', () => {
    expect(severityFor('fontSize')).toBe('major');
    expect(severityFor('width', 400)).toBe('minor');
    expect(severityFor('height')).toBe('minor');
    expect(severityFor('borderRadius', 2)).toBe('minor');
    expect(severityFor('color', 0)).toBe('major');
    expect(severityFor('fontFamily')).toBe('major');
  });
});
