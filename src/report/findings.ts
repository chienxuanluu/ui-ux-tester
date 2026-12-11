import crypto from 'node:crypto';
import type {
  CheckDefinition,
  CheckResult,
  Finding,
  Severity,
  Viewport,
  CheckGroup
} from '../types/domain.js';

export function fingerprint(parts: Record<string, unknown>): string {
  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 8);
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'page';
}

export function makeFinding(
  result: CheckResult,
  rule: CheckDefinition | undefined,
  opts: {
    sessionId: string;
    pageId: string;
    viewport: Viewport;
    url?: string;
    state?: Record<string, unknown>;
  }
): Finding {
  const now = new Date().toISOString();
  const evidenceContent = (result.evidence?.[0]?.content ?? {}) as Record<string, unknown>;
  const selector = typeof evidenceContent.selector === 'string' ? evidenceContent.selector : '';
  const componentKey =
    typeof evidenceContent.componentKey === 'string' ? evidenceContent.componentKey : selector;
  const property = typeof evidenceContent.property === 'string' ? evidenceContent.property : '';
  const group = result.checkId.split('.')[0] as CheckGroup;
  const advisory = rule?.advisory === true;
  const severity: Severity = rule?.severity ?? result.severity ?? 'minor';
  const pageSlug = slugify(opts.pageId);
  const fp = fingerprint({
    selector,
    componentKey,
    property,
    viewport: opts.viewport,
    state: opts.state ?? {}
  });

  const description =
    `Expected ${String(result.expected)} but found ${String(result.actual)}.` +
    (rule ? ` Standard: ${rule.standard}.` : '') +
    (advisory ? ' Advisory heuristic (no blocking standard).' : '');
  const reproductionSteps = [
    `Open ${opts.url ?? opts.pageId} at ${opts.viewport.name} ${opts.viewport.width}×${opts.viewport.height}.`,
    selector ? `Inspect element: ${selector}.` : 'Inspect the affected area.',
    `Compare expected (${String(result.expected)}) vs actual (${String(result.actual)}).`
  ];

  return {
    id: `F-${pageSlug}-${result.checkId}-${fp}`,
    sessionId: opts.sessionId,
    pageId: opts.pageId,
    checkId: result.checkId,
    category: advisory ? 'advisory' : group,
    title: rule?.advisory && result.title ? result.title : (rule?.title ?? result.title ?? result.checkId),
    description,
    reproductionSteps,
    location: {
      selector: selector || undefined,
      componentKey: componentKey || undefined,
      viewport: opts.viewport,
      state: opts.state,
      url: opts.url
    },
    expected: result.expected,
    actual: result.actual,
    evidence: result.evidence ?? [],
    standardRef: result.standardRef,
    severity,
    status: 'open',
    history: [{ at: now, actor: 'runner', from: 'open', to: 'open' }],
    createdAt: now,
    updatedAt: now
  };
}