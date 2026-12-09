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
    const node = violation.nodes[0];
    const selector = node?.target?.join(' ') ?? 'document';
    results.push({
      id: `${pageId}-a11y-${violation.id}-${results.length}`,
      checkId: `a11y.${violation.id}`,
      pageId,
      status: 'fail',
      expected: violation.help,
      actual: violation.description,
      evidence: [
        makeEvidence(
          'axe',
          {
            selector,
            property: violation.id,
            impact: violation.impact,
            helpUrl: violation.helpUrl,
            nodes: violation.nodes.slice(0, 3)
          },
          { viewport, source: 'axe-core' }
        )
      ],
      standardRef: violation.helpUrl,
      severity: violation.impact === 'critical' ? 'blocker' : 'major'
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