import type { Finding } from '../types/domain.js';

function tokens(selector?: string): Set<string> {
  return new Set((selector ?? '').split(/[\s>#.[\]=]+/).filter(Boolean));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

export interface MatchResult {
  matched?: Finding;
  locationChanged: boolean;
}

/**
 * Match a re-run finding to an existing finding.
 * Exact ID match first; otherwise similarity fallback on
 * pageId/checkId/componentKey/property/viewport/state with selector Jaccard >= 0.6.
 */
export function matchFinding(existing: Finding[], candidate: Finding): MatchResult {
  const exact = existing.find((f) => f.id === candidate.id);
  if (exact) return { matched: exact, locationChanged: false };

  const similar = existing.find((f) => {
    if (f.pageId !== candidate.pageId || f.checkId !== candidate.checkId) return false;
    const fv = f.location.viewport;
    const cv = candidate.location.viewport;
    if (fv.width !== cv.width || fv.height !== cv.height || fv.name !== cv.name) return false;
    if ((f.location.componentKey ?? '') !== (candidate.location.componentKey ?? '')) return false;
    return jaccard(tokens(f.location.selector), tokens(candidate.location.selector)) >= 0.6;
  });

  if (similar) return { matched: similar, locationChanged: true };
  return { locationChanged: false };
}