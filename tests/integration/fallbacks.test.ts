import { describe, it, expect } from 'vitest';
import { resolveBrowserPolicy } from '../../src/browser/fallback-policy.js';
import { loadFigmaDesign } from '../../src/design/figma-adapter.js';
import { readThemeEnvironment } from '../../src/config/theme-toml.js';
import { lookupShopifyDev } from '../../src/design/shopify-dev-mcp.js';

describe('fallback / error paths', () => {
  it('automation uses Playwright; exploration falls back to Chrome read-only when built-in unavailable', () => {
    expect(resolveBrowserPolicy({ purpose: 'automation' }).mode).toBe('playwright');
    const p = resolveBrowserPolicy({ purpose: 'exploration', builtInAvailable: false, chromeFallbackAllowed: true });
    expect(p.mode).toBe('claude-in-chrome');
    expect(p.readOnly).toBe(true);
  });

  it('stops when no browser is available', () => {
    expect(() => resolveBrowserPolicy({ purpose: 'exploration', builtInAvailable: false, chromeFallbackAllowed: false })).toThrow();
  });

  it('Figma fallback does not block', async () => {
    const ctx = await loadFigmaDesign('ref');
    expect(ctx.fallbackUsed).toBe(true);
  });

  it('Shopify Dev MCP missing returns null (does not block)', async () => {
    expect(await lookupShopifyDev('liquid schema')).toBeNull();
  });

  it('missing shopify.theme.toml gives a clear error', () => {
    expect(() => readThemeEnvironment('qa', '/nonexistent/shopify.theme.toml')).toThrow(/not found/);
  });
});