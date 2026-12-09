import { describe, it, expect } from 'vitest';
import { matchFinding } from '../../src/report/retest-matching.js';
import type { Finding } from '../../src/types/domain.js';
import { validFinding } from '../fixtures/sample-state.js';

const base = (): Finding => {
  const f = JSON.parse(JSON.stringify(validFinding)) as Finding;
  f.location.selector = 'body';
  f.location.componentKey = 'body';
  return f;
};

describe('retest matching', () => {
  it('exact ID match is not location_changed', () => {
    const f = base();
    const m = matchFinding([f], { ...f });
    expect(m.matched?.id).toBe(f.id);
    expect(m.locationChanged).toBe(false);
  });

  it('similarity fallback flags location_changed when selector differs but component matches', () => {
    const f = base();
    const candidate = { ...f, id: 'F-home-typography-body-size-ffffffff', location: { ...f.location, selector: 'body' } };
    const m = matchFinding([f], candidate);
    expect(m.matched?.id).toBe(f.id);
    expect(m.locationChanged).toBe(true);
  });

  it('does not match a different check', () => {
    const f = base();
    const candidate = { ...f, id: 'F-home-spacing-container-padding-ffffffff', checkId: 'spacing.container-padding' };
    const m = matchFinding([f], candidate);
    expect(m.matched).toBeUndefined();
  });
});