import type { Page } from 'playwright';
import type { Catalogue, CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';
import { compareValue, type DesignContext } from '../design/compare.js';

export async function checkSpacing(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  viewport: Viewport,
  design?: DesignContext
): Promise<CheckResult[]> {
  const rules = catalogue.rules.filter((r) => r.group === 'spacing' && r.phase === 1);
  const measured = await page.evaluate(() => {
    const el = document.querySelector('main') ?? document.body;
    const cs = getComputedStyle(el);
    const paddings = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map((v) => parseFloat(v) || 0);
    return { selector: el.tagName.toLowerCase(), minPadding: Math.min(...paddings) };
  });

  const results: CheckResult[] = [];
  for (const rule of rules) {
    if (rule.id === 'spacing.container-padding') {
      const actual = `${measured.minPadding}px`;
      const cmp = design ? compareValue(rule.id, actual, design) : { hasDesign: false, match: measured.minPadding >= 8, expected: rule.expected, actual };
      const pass = cmp.hasDesign ? cmp.match : measured.minPadding >= 8;
      results.push({
        id: `${pageId}-${rule.id}`,
        checkId: rule.id,
        pageId,
        status: pass ? 'pass' : 'fail',
        expected: cmp.hasDesign ? cmp.expected : (rule.expected ?? '>=8px'),
        actual,
        evidence: [makeEvidence('computed', { selector: measured.selector, property: 'padding', value: actual }, { viewport })],
        standardRef: rule.standard_url,
        severity: cmp.hasDesign ? 'major' : rule.severity
      });
    }
  }
  return results;
}