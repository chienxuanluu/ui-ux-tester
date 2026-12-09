import type { Evidence, Finding, Severity } from '../types/domain.js';

export const SEVERITY_RUBRIC: Record<Severity, string> = {
  blocker: 'Blocks purchase/checkout or severe accessibility failure (e.g. keyboard trap, CTA contrast fail)',
  major: 'Affects primary UX/conversion or violates WCAG 2.2 AA / Shopify Theme Store requirement',
  minor: 'Cosmetic issue, small spacing drift, or advisory heuristic without a blocking standard'
};

export function classifyImpact(description: string): Severity {
  const d = description.toLowerCase();
  if (/(checkout|purchase|cart|keyboard trap|cannot buy|blocker)/.test(d)) return 'blocker';
  if (/(wcag|contrast|accessib|primary|conversion|navigation|form)/.test(d)) return 'major';
  return 'minor';
}

/** Override requires a reason and evidence; recorded in history by state-machine. */
export function validateOverride(reason?: string, evidence?: Evidence[]): void {
  if (!reason || reason.trim().length === 0) {
    throw new Error('Severity override requires a reason');
  }
  if (!evidence || evidence.length === 0) {
    throw new Error('Severity override requires evidence');
  }
}

export function applySeverityOverride(
  finding: Finding,
  newSeverity: Severity,
  reason: string,
  evidence: Evidence[]
): Finding {
  validateOverride(reason, evidence);
  const now = new Date().toISOString();
  finding.severity = newSeverity;
  finding.updatedAt = now;
  finding.history.push({
    at: now,
    actor: 'tester',
    from: finding.status,
    to: finding.status,
    reason: `Severity override → ${newSeverity}: ${reason}`,
    evidence
  });
  return finding;
}