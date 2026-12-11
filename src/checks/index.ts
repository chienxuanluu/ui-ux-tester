import type { Page } from 'playwright';
import type { Catalogue, CheckGroup, CheckResult, Finding, Viewport } from '../types/domain.js';
import { makeFinding } from '../report/findings.js';
import type { DesignContext } from '../design/compare.js';
import { checkDesignParity } from '../design/parity.js';
import { checkTypography } from './typography.js';
import { checkSpacing } from './spacing.js';
import { checkDomW3c } from './dom-w3c.js';
import { checkA11y } from './a11y.js';
import { checkKeyboardFocus } from './a11y-interaction.js';
import { checkSpelling } from './spelling.js';

export interface RunPageChecksOptions {
  groups?: CheckGroup[];
  viewport: Viewport;
  sessionId?: string;
  state?: Record<string, unknown>;
  design?: DesignContext;
  evidenceDir?: string;
}

export async function runPageChecks(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  opts: RunPageChecksOptions
): Promise<{ results: CheckResult[]; findings: Finding[] }> {
  const groups = opts.groups ?? ['typography', 'spacing', 'dom-w3c', 'a11y'];
  const viewport = opts.viewport;
  const sessionId = opts.sessionId ?? 'session';
  const results: CheckResult[] = [];

  if (groups.includes('typography')) {
    results.push(...(await checkTypography(page, pageId, catalogue, viewport, opts.design)));
    results.push(...(await checkSpelling(page, pageId, viewport)));
  }
  if (groups.includes('spacing')) results.push(...(await checkSpacing(page, pageId, catalogue, viewport, opts.design)));
  if (groups.includes('dom-w3c')) results.push(...(await checkDomW3c(page, pageId, catalogue, viewport)));
  if (groups.includes('a11y')) {
    results.push(...(await checkA11y(page, pageId, catalogue, viewport)));
    results.push(...(await checkKeyboardFocus(page, pageId, catalogue, viewport)));
  }
  if (opts.design?.sections && Object.keys(opts.design.sections).length > 0) {
    results.push(
      ...(
        await checkDesignParity(page, pageId, viewport, opts.design, {
          evidenceDir: opts.evidenceDir
        })
      ).results
    );
  }

  // Surface catalogue Phase 1 rules that were not covered (e.g. manual keyboard/focus checks)
  // so the report shows coverage gaps instead of silently omitting them.
  const covered = new Set(results.map((r) => r.checkId));
  for (const rule of catalogue.rules.filter((r) => r.phase === 1 && groups.includes(r.group))) {
    if (!covered.has(rule.id)) {
      results.push({
        id: `${pageId}-${rule.id}-not_run`,
        checkId: rule.id,
        pageId,
        status: 'not_run',
        expected: rule.title,
        actual: rule.method === 'manual' ? 'manual check required' : 'not implemented',
        evidence: [],
        standardRef: rule.standard_url,
        severity: rule.severity
      });
    }
  }

  const findings: Finding[] = [];
  for (const result of results) {
    if (result.status !== 'fail') continue;
    if (!result.evidence || result.evidence.length === 0) {
      result.status = 'unknown';
      continue;
    }
    const rule = catalogue.rules.find((r) => r.id === result.checkId);
    const hasDesign = opts.design?.values?.[result.checkId] !== undefined;
    const effectiveRule = hasDesign && rule ? { ...rule, advisory: false, severity: 'major' as const } : rule;
    const finding = makeFinding(result, effectiveRule, {
      sessionId,
      pageId,
      viewport,
      url: page.url(),
      state: opts.state
    });
    result.findingId = finding.id;
    findings.push(finding);
  }

  return { results, findings };
}