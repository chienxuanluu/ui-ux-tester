import type { Page } from 'playwright';
import type { Catalogue, CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';
import { compareValue, type DesignContext } from '../design/compare.js';

export async function checkTypography(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  viewport: Viewport,
  design?: DesignContext
): Promise<CheckResult[]> {
  const rules = catalogue.rules.filter((r) => r.group === 'typography' && r.phase === 1);
  const measured = await page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    const fontSize = parseFloat(cs.fontSize);
    const lh = cs.lineHeight;
    const lineHeight = lh === 'normal' ? fontSize * 1.2 : parseFloat(lh);
    return { fontSize, lineHeight, ratio: lineHeight / fontSize };
  });

  const results: CheckResult[] = [];
  for (const rule of rules) {
    if (rule.id === 'typography.body-size') {
      const actual = `${measured.fontSize}px`;
      const cmp = design ? compareValue(rule.id, actual, design) : { hasDesign: false, match: measured.fontSize >= 16, expected: rule.expected, actual };
      const pass = cmp.hasDesign ? cmp.match : measured.fontSize >= 16;
      results.push({
        id: `${pageId}-${rule.id}`,
        checkId: rule.id,
        pageId,
        status: pass ? 'pass' : 'fail',
        expected: cmp.hasDesign ? cmp.expected : (rule.expected ?? '>=16px'),
        actual,
        evidence: [makeEvidence('computed', { selector: 'body', property: 'font-size', value: actual }, { viewport })],
        standardRef: rule.standard_url,
        severity: cmp.hasDesign ? 'major' : rule.severity
      });
    } else if (rule.id === 'typography.line-height') {
      const actual = measured.ratio.toFixed(2);
      const pass = measured.ratio >= 1.4;
      results.push({
        id: `${pageId}-${rule.id}`,
        checkId: rule.id,
        pageId,
        status: pass ? 'pass' : 'fail',
        expected: rule.expected ?? '>=1.4',
        actual,
        evidence: [makeEvidence('computed', { selector: 'body', property: 'line-height', value: actual }, { viewport })],
        standardRef: rule.standard_url,
        severity: rule.severity
      });
    }
  }
  return results;
}