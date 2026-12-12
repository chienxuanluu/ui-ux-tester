import { describe, it, expect } from 'vitest';
import {
  SEVERITY_RUBRIC,
  classifyImpact,
  validateOverride,
  applySeverityOverride
} from '../../src/report/severity.js';
import type { Evidence, Finding } from '../../src/types/domain.js';

function finding(): Finding {
  return {
    id: 'F-home-dom-w3c-empty-href-abcdef12',
    title: 'Empty link',
    severity: 'minor',
    category: 'dom-w3c',
    status: 'open',
    expected: 'non-empty href',
    actual: 'href=""',
    standardRef: 'WCAG 2.4.4',
    location: { selector: 'a', viewport: { width: 1440, height: 900, name: 'desktop' } },
    evidence: [],
    history: []
  } as unknown as Finding;
}

const evidence: Evidence[] = [
  { type: 'dom', content: { selector: 'a' }, capturedAt: new Date().toISOString() }
];

describe('severity rubric', () => {
  it('covers all three severities', () => {
    expect(Object.keys(SEVERITY_RUBRIC).sort()).toEqual(['blocker', 'major', 'minor']);
  });

  it('classifies purchase/checkout impact as blocker', () => {
    expect(classifyImpact('Checkout button does not respond')).toBe('blocker');
    expect(classifyImpact('purchase flow broken')).toBe('blocker');
    expect(classifyImpact('cart drawer never opens')).toBe('blocker');
    expect(classifyImpact('keyboard trap in modal')).toBe('blocker');
  });

  it('classifies accessibility and primary-flow issues as major', () => {
    expect(classifyImpact('WCAG 2.2 1.4.3 contrast failure')).toBe('major');
    expect(classifyImpact('Primary navigation missing')).toBe('major');
    expect(classifyImpact('form field unlabeled')).toBe('major');
  });

  it('classifies cosmetic drift as minor', () => {
    expect(classifyImpact('2px padding drift on a card')).toBe('minor');
    expect(classifyImpact('letter spacing slightly off')).toBe('minor');
  });
});

describe('severity override', () => {
  it('requires a non-blank reason', () => {
    expect(() => validateOverride(undefined, evidence)).toThrow(/reason/i);
    expect(() => validateOverride('   ', evidence)).toThrow(/reason/i);
    expect(() => validateOverride('manual QA confirmed', evidence)).not.toThrow();
  });

  it('requires evidence', () => {
    expect(() => validateOverride('manual QA confirmed', [])).toThrow(/evidence/i);
    expect(() => validateOverride('manual QA confirmed', undefined)).toThrow(/evidence/i);
  });

  it('applies the override, bumps updatedAt, and records history with the reason', () => {
    const f = finding();
    const before = f.updatedAt;
    applySeverityOverride(f, 'blocker', 'CTA unclickable on mobile', evidence);

    expect(f.severity).toBe('blocker');
    expect(f.updatedAt).toBeDefined();
    expect(f.updatedAt === before).toBe(false);
    const last = f.history.at(-1)!;
    expect(last.actor).toBe('tester');
    expect(last.reason).toContain('Severity override → blocker');
    expect(last.reason).toContain('CTA unclickable on mobile');
    expect(last.evidence).toBe(evidence);
  });

  it('does not mutate when the override is invalid', () => {
    const f = finding();
    expect(() => applySeverityOverride(f, 'blocker', '', evidence)).toThrow();
    expect(f.severity).toBe('minor');
    expect(f.history).toHaveLength(0);
  });
});