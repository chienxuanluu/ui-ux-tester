import { describe, it, expect } from 'vitest';
import { resolveConcurrency, mapWithConcurrency, DEFAULT_CONCURRENCY } from '../../src/orchestrator/concurrency.js';

describe('concurrency', () => {
  it('defaults are 3 pages / 2 groups / 6 contexts', () => {
    expect(resolveConcurrency()).toEqual(DEFAULT_CONCURRENCY);
  });

  it('caps are enforced', () => {
    const c = resolveConcurrency({ maxPages: 99, maxGroupsPerPage: 99, maxContexts: 99 });
    expect(c.maxPages).toBe(8);
    expect(c.maxGroupsPerPage).toBe(4);
    expect(c.maxContexts).toBe(12);
  });

  it('mapWithConcurrency preserves order and respects limit', async () => {
    let active = 0;
    let maxActive = 0;
    const items = [1, 2, 3, 4, 5];
    const out = await mapWithConcurrency(items, 2, async (n) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 10));
      active--;
      return n * 2;
    });
    expect(out).toEqual([2, 4, 6, 8, 10]);
    expect(maxActive).toBeLessThanOrEqual(2);
  });
});