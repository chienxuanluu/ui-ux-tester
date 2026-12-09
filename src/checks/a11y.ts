import type { Page } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import type { Catalogue, CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';

export async function checkA11y(
  page: Page,
  pageId: string,
  _catalogue: Catalogue,
  viewport: Viewport
): Promise<CheckResult[]> {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();

  const results: CheckResult[] = [];
  for (const violation of axe.violations) {
    const nodes = violation.nodes.length ? violation.nodes : [{ target: ['document'], html: '', failureSummary: '' }];
    nodes.forEach((node, i) => {
      const selector = node.target?.join(' ') ?? 'document';
      results.push({
        id: `${pageId}-a11y-${violation.id}-${i}`,
        checkId: `a11y.${violation.id}`,
        pageId,
        status: 'fail',
        expected: violation.help,
        actual: node.failureSummary ?? violation.description,
        evidence: [
          makeEvidence(
            'axe',
            {
              selector,
              property: violation.id,
              impact: violation.impact,
              helpUrl: violation.helpUrl,
              node
            },
            { viewport, source: 'axe-core' }
          )
        ],
        standardRef: violation.helpUrl,
        severity: violation.impact === 'critical' ? 'blocker' : 'major'
      });
    });
  }

  if (results.length === 0) {
    results.push({
      id: `${pageId}-a11y-pass`,
      checkId: 'a11y.axe',
      pageId,
      status: 'pass',
      expected: 'No WCAG 2.2 AA violations',
      actual: 'no violations',
      evidence: [makeEvidence('axe', { selector: 'document', violations: 0 }, { viewport })],
      standardRef: 'https://www.w3.org/TR/WCAG22/',
      severity: 'minor'
    });
  }

  return results;
}