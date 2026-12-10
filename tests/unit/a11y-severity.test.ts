import { describe, it, expect } from 'vitest';
import { axeSeverity } from '../../src/checks/a11y.js';
import { makeFinding } from '../../src/report/findings.js';
import type { CheckResult } from '../../src/types/domain.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

describe('axe severity and titles', () => {
  it('does not turn every critical axe rule into a blocker', () => {
    expect(axeSeverity('image-alt', 'critical')).toBe('major');
    expect(axeSeverity('aria-required-parent', 'critical')).toBe('major');
    expect(axeSeverity('button-name', 'critical')).toBe('major');
  });

  it('keeps target-size minor', () => {
    expect(axeSeverity('target-size', 'serious')).toBe('minor');
  });

  it('uses the axe help text as the finding title when there is no catalogue rule', () => {
    const result: CheckResult = {
      id: 'home-aria-0',
      checkId: 'a11y.aria-required-parent',
      pageId: 'home',
      status: 'fail',
      title: 'Required ARIA parent role not present',
      expected: 'Required ARIA parent role not present',
      actual: 'no tablist parent',
      evidence: [
        {
          type: 'axe',
          content: { selector: '.card > a', property: 'aria-required-parent' },
          capturedAt: new Date().toISOString()
        }
      ],
      standardRef: 'https://dequeuniversity.com/rules/axe/4.10/aria-required-parent',
      severity: 'major'
    };
    const finding = makeFinding(result, undefined, { sessionId: 's', pageId: 'home', viewport });
    expect(finding.title).toBe('Required ARIA parent role not present');
    expect(finding.severity).toBe('major');
  });
});