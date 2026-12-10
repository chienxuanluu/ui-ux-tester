import { describe, it, expect } from 'vitest';
import { makeFinding } from '../../src/report/findings.js';
import type { CheckResult } from '../../src/types/domain.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

function result(id: string, selector: string): CheckResult {
  return {
    id,
    checkId: 'dom-w3c.empty-href',
    pageId: 'home',
    status: 'fail',
    expected: 'non-empty href',
    actual: 'href=""',
    evidence: [{ type: 'dom', content: { selector, property: 'dom-w3c.empty-href' }, capturedAt: new Date().toISOString() }],
    standardRef: 'https://www.w3.org/TR/WCAG22/',
    severity: 'major'
  };
}

describe('finding ID stability', () => {
  it('produces the same ID for the same element across runs', () => {
    const a = makeFinding(result('home-empty-href-0', 'section:nth-of-type(1) > a'), undefined, {
      sessionId: 's',
      pageId: 'home',
      viewport
    });
    const b = makeFinding(result('home-empty-href-99', 'section:nth-of-type(1) > a'), undefined, {
      sessionId: 's',
      pageId: 'home',
      viewport
    });
    expect(a.id).toBe(b.id);
  });

  it('produces different IDs for different elements', () => {
    const a = makeFinding(result('home-empty-href-0', 'section:nth-of-type(1) > a'), undefined, {
      sessionId: 's',
      pageId: 'home',
      viewport
    });
    const b = makeFinding(result('home-empty-href-1', 'section:nth-of-type(2) > a'), undefined, {
      sessionId: 's',
      pageId: 'home',
      viewport
    });
    expect(a.id).not.toBe(b.id);
  });
});