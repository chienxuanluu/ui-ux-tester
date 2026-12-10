import { describe, it, expect } from 'vitest';
import { recommendTestConfig } from '../../src/preflight/machine-profile.js';

describe('machine-aware test recommendation', () => {
  it('uses the full default budget on a comfortable machine', () => {
    expect(
      recommendTestConfig({ cpuCores: 8, totalMemGB: 16, freeMemGB: 10, platform: 'darwin' })
    ).toMatchObject({ maxPages: 3, maxGroupsPerPage: 2, maxContexts: 6, headless: true });
  });

  it('reduces contexts on an 8GB machine', () => {
    expect(
      recommendTestConfig({ cpuCores: 4, totalMemGB: 8, freeMemGB: 4, platform: 'darwin' })
    ).toMatchObject({ maxPages: 2, maxGroupsPerPage: 2, maxContexts: 4, headless: true });
  });

  it('runs one page at a time on a small or memory-constrained machine', () => {
    expect(
      recommendTestConfig({ cpuCores: 2, totalMemGB: 4, freeMemGB: 2, platform: 'darwin' })
    ).toMatchObject({ maxPages: 1, maxGroupsPerPage: 1, maxContexts: 2, headless: true });
    expect(
      recommendTestConfig({ cpuCores: 2, totalMemGB: 4.5, freeMemGB: 0.2, platform: 'darwin' })
    ).toMatchObject({ maxPages: 1, maxContexts: 2 });
  });
});