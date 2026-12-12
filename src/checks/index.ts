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
import { checkActions } from './actions.js';
import type { ActionPlan } from '../config/action-plan.js';

export interface RunPageChecksOptions {
  groups?: CheckGroup[];
  viewport: Viewport;
  sessionId?: string;
  state?: Record<string, unknown>;
  design?: DesignContext;
  evidenceDir?: string;
  actions?: ActionPlan;
  pagePath?: string;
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

  // A failing group is reported as not-run with its reason; it must never take
  // the other groups (or the page) down with it.
  const runGroup = async (group: CheckGroup, run: () => Promise<CheckResult[]>): Promise<void> => {
    try {
      results.push(...(await run()));
    } catch (err) {
      const reason = (err as Error).message || String(err);
      for (const rule of catalogue.rules.filter((r) => r.group === group && r.phase === 1)) {
        results.push({
          id: `${pageId}-${rule.id}-not_run`,
          checkId: rule.id,
          pageId,
          status: 'not_run',
          expected: rule.title,
          actual: `check group errored: ${reason}`,
          evidence: [],
          standardRef: rule.standard_url,
          severity: rule.severity
        });
      }
    }
  };

  if (groups.includes('typography')) {
    await runGroup('typography', async () => {
      const out = await checkTypography(page, pageId, catalogue, viewport, opts.design);
      out.push(...(await checkSpelling(page, pageId, viewport)));
      return out;
    });
  }
  if (groups.includes('spacing')) {
    await runGroup('spacing', () => checkSpacing(page, pageId, catalogue, viewport, opts.design));
  }
  if (groups.includes('dom-w3c')) {
    await runGroup('dom-w3c', () => checkDomW3c(page, pageId, catalogue, viewport));
  }
  if (groups.includes('a11y')) {
    await runGroup('a11y', async () => {
      const out = await checkA11y(page, pageId, catalogue, viewport);
      out.push(...(await checkKeyboardFocus(page, pageId, catalogue, viewport)));
      return out;
    });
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

  // Actions mutate the DOM, so they run last: after every measurement group and
  // after design parity.
  if (groups.includes('actions') && opts.actions) {
    const pagePath = opts.pagePath ?? new URL(page.url()).pathname;
    await runGroup('actions', () =>
      checkActions(page, pageId, catalogue, {
        actions: opts.actions!,
        pagePath,
        evidenceDir: opts.evidenceDir,
        viewport
      })
    );
  }

  // Surface catalogue Phase 1 rules that were not covered (e.g. manual keyboard/focus checks)
  // so the report shows coverage gaps instead of silently omitting them.
  const covered = new Set(results.map((r) => r.checkId));
  // Action rules are driven by the tester's plan; when the plan ran for this
  // page, rules with no matching action are intentionally silent, not missing.
  const actionsRan = groups.includes('actions') && opts.actions !== undefined;
  for (const rule of catalogue.rules.filter((r) => r.phase === 1 && groups.includes(r.group))) {
    if (rule.group === 'actions' && actionsRan) continue;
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