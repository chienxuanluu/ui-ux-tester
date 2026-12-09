import type { Finding, SessionState } from '../types/domain.js';

/** Merge incoming findings into state without duplicates (stable ID keyed). */
export function mergeFindings(state: SessionState, incoming: Finding[]): SessionState {
  const map = new Map(state.findings.map((f) => [f.id, f]));
  for (const f of incoming) map.set(f.id, f);
  state.findings = Array.from(map.values());
  return state;
}