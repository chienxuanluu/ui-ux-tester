import { describe, it, expect } from 'vitest';
import { loadFigmaDesign } from '../../src/design/figma-adapter.js';
import { fallbackDesignContext } from '../../src/design/fallback.js';

describe('Figma adapter / fallback', () => {
  it('falls back with NEEDS_REVIEW when no MCP client is available', async () => {
    const ctx = await loadFigmaDesign('figma-ref');
    expect(ctx.fallbackUsed).toBe(true);
    expect(ctx.needsReview).toBe(true);
    expect(ctx.values).toEqual({});
  });

  it('falls back when the MCP client throws (no fabricated values)', async () => {
    const ctx = await loadFigmaDesign('ref', {
      getDesignContext: async () => {
        throw new Error('MCP unavailable');
      }
    });
    expect(ctx.fallbackUsed).toBe(true);
    expect(ctx.needsReview).toBe(true);
  });

  it('uses Figma design context when the client succeeds', async () => {
    const ctx = await loadFigmaDesign('ref', {
      getDesignContext: async () => ({ 'spacing.container-padding': '16px' })
    });
    expect(ctx.source).toBe('figma');
    expect(ctx.fallbackUsed).toBe(false);
    expect(ctx.values['spacing.container-padding']).toBe('16px');
  });

  it('manual fallback records provided measurements only', () => {
    const ctx = fallbackDesignContext(undefined, { 'typography.body-size': '18px' });
    expect(ctx.source).toBe('manual');
    expect(ctx.values['typography.body-size']).toBe('18px');
    expect(ctx.needsReview).toBe(true);
  });
});