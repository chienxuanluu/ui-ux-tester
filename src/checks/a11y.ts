import type { Page } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import type { Catalogue, CheckResult, Severity, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';

/**
 * Axe's impact is not a release blocker. Image alt / ARIA / button name are
 * important, but they do not stop a purchase; the rubric reserves `blocker`
 * for keyboard traps, checkout failures and severe CTA failures.
 */
export function axeSeverity(id: string, impact?: string | null): Severity {
  if (id === 'target-size') return 'minor';
  if (impact === 'critical' || impact === 'serious') return 'major';
  return 'minor';
}

export async function checkA11y(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  viewport: Viewport
): Promise<CheckResult[]> {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();

  const results: CheckResult[] = [];
  const violated = new Set<string>();

  for (const violation of axe.violations) {
    const checkId = `a11y.${violation.id}`;
    violated.add(checkId);
    const nodes = violation.nodes.length ? violation.nodes : [{ target: ['document'], html: '', failureSummary: '' }];
    nodes.forEach((node, i) => {
      const selector = node.target?.join(' ') ?? 'document';
      results.push({
        id: `${pageId}-a11y-${violation.id}-${i}`,
        checkId,
        pageId,
        status: 'fail',
        title: violation.help,
        expected: violation.help,
        actual: node.failureSummary ?? violation.description,
        evidence: [
          makeEvidence(
            'axe',
            {
              selector,
              componentKey: selector.split(' > ')[0],
              property: violation.id,
              impact: violation.impact,
              helpUrl: violation.helpUrl,
              node
            },
            { viewport, source: 'axe-core' }
          )
        ],
        standardRef: violation.helpUrl,
        severity: axeSeverity(violation.id, violation.impact)
      });
    });
  }

  // A rule with no violation is not "not_run". Record axe passes so the
  // report does not mislabel evaluated rules (e.g. target-size on mobile).
  for (const rule of catalogue.rules.filter((r) => r.group === 'a11y' && r.phase === 1)) {
    if (violated.has(rule.id)) continue;
    const axeId = rule.id.replace(/^a11y\./, '');
    const passed = axe.passes.some((p) => p.id === axeId);
    const incomplete = axe.incomplete.some((p) => p.id === axeId);
    if (!passed && !incomplete) continue;
    results.push({
      id: `${pageId}-${rule.id}-axe`,
      checkId: rule.id,
      pageId,
      status: passed ? 'pass' : 'unknown',
      title: rule.title,
      expected: rule.title,
      actual: passed ? 'axe: no violations' : 'axe: needs manual review (incomplete)',
      evidence: [
        makeEvidence(
          'axe',
          { selector: 'document', property: axeId, result: passed ? 'pass' : 'incomplete' },
          { viewport, source: 'axe-core' }
        )
      ],
      standardRef: rule.standard_url,
      severity: rule.severity
    });
  }

  if (results.length === 0) {
    results.push({
      id: `${pageId}-a11y-pass`,
      checkId: 'a11y.axe',
      pageId,
      status: 'pass',
      title: 'No WCAG 2.2 AA violations',
      expected: 'No WCAG 2.2 AA violations',
      actual: 'no violations',
      evidence: [makeEvidence('axe', { selector: 'document', violations: 0 }, { viewport })],
      standardRef: 'https://www.w3.org/TR/WCAG22/',
      severity: 'minor'
    });
  }

  return results;
}