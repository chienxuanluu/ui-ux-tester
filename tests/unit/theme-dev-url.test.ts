import { describe, it, expect } from 'vitest';
import { parseThemeDevPreviewUrl, isStorefrontPasswordUrl } from '../../src/browser/theme-dev-url.js';

const SAMPLE = `success

Preview your theme (t)

  http://127.0.0.1:9292

Next steps

  Share your theme preview (p) https://cinch-theme-skgvgfmj.myshopify.com/?preview_theme_id=211501121905

  Customize your theme at the theme editor (e)

  Preview your gift cards (g)
`;

describe('theme dev preview URL', () => {
  it('prefers the local 127.0.0.1 URL over the password-protected share URL', () => {
    expect(parseThemeDevPreviewUrl(SAMPLE)).toBe('http://127.0.0.1:9292');
  });

  it('accepts localhost as well as 127.0.0.1', () => {
    expect(parseThemeDevPreviewUrl('Preview your theme\n http://localhost:9292\n')).toBe(
      'http://localhost:9292'
    );
  });

  it('ignores ANSI color codes around the URL', () => {
    expect(parseThemeDevPreviewUrl('\u001b[32mhttp://127.0.0.1:9292\u001b[0m')).toBe(
      'http://127.0.0.1:9292'
    );
  });

  it('returns null when no local preview URL is present', () => {
    expect(parseThemeDevPreviewUrl('https://shop.myshopify.com/?preview_theme_id=1')).toBeNull();
  });
});

describe('storefront password redirect', () => {
  it('detects /password on the local preview URL', () => {
    expect(isStorefrontPasswordUrl('http://127.0.0.1:9292/password')).toBe(true);
    expect(isStorefrontPasswordUrl('http://127.0.0.1:9292/password?return_url=%2F')).toBe(true);
  });

  it('accepts normal preview pages', () => {
    expect(isStorefrontPasswordUrl('http://127.0.0.1:9292/')).toBe(false);
    expect(isStorefrontPasswordUrl('http://127.0.0.1:9292/products/tee')).toBe(false);
  });

  it('ignores invalid URLs', () => {
    expect(isStorefrontPasswordUrl('not-a-url')).toBe(false);
  });
});