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

describe('finding ID uniqueness', () => {
  it('does not collapse multiple instances with the same selector', () => {
    const a = makeFinding(result('home-empty-href-0', 'a'), undefined, { sessionId: 's', pageId: 'home', viewport });
    const b = makeFinding(result('home-empty-href-1', 'a'), undefined, { sessionId: 's', pageId: 'home', viewport });
    expect(a.id).not.toBe(b.id);
  });
});