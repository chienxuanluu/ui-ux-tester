import type { Evidence, Finding, FindingStatus, HistoryEntry } from '../types/domain.js';

const ALLOWED: Record<FindingStatus, FindingStatus[]> = {
  open: ['fixed'],
  fixed: ['in_retest'],
  in_retest: ['qa_done', 'qa_rejected'],
  qa_done: [],
  qa_rejected: ['fixed']
};

export function transition(
  finding: Finding,
  to: FindingStatus,
  actor: HistoryEntry['actor'],
  opts: { reason?: string; evidence?: Evidence[]; retestRoundId?: string } = {}
): Finding {
  if (!ALLOWED[finding.status].includes(to)) {
    throw new Error(`Invalid transition ${finding.status} → ${to}`);
  }
  if ((to === 'qa_done' || to === 'qa_rejected') && actor === 'tester') {
    throw new Error('Only agent/runner may finalize QA verdicts');
  }
  if (to === 'qa_rejected' && (!opts.reason || !opts.evidence?.length)) {
    throw new Error('qa_rejected requires reason and evidence');
  }
  if (to === 'qa_done' && !opts.evidence?.length) {
    throw new Error('qa_done requires new evidence');
  }
  const now = new Date().toISOString();
  finding.history.push({
    at: now,
    actor,
    from: finding.status,
    to,
    reason: opts.reason,
    evidence: opts.evidence,
    retestRoundId: opts.retestRoundId
  });
  finding.status = to;
  finding.updatedAt = now;
  return finding;
}