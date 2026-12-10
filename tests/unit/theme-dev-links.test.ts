import { describe, it, expect } from 'vitest';
import { parseThemeDevLinks, resolveThemeDevLink } from '../../src/browser/theme-dev-links.js';

const SAMPLE = `success

Preview your theme (t)

  http://127.0.0.1:9292

Next steps

  Share your theme preview (p) https://cinch-theme-skgvgfmj.myshopify.com/?preview_theme_id=211501121905

  Customize your theme at the theme editor (e)

  Preview your gift cards (g)
`;

describe('theme dev links', () => {
  it('parses the local preview and share links from theme dev output', () => {
    const links = parseThemeDevLinks(SAMPLE);
    expect(links).toEqual([
      {
        kind: 'local',
        label: 'Local preview (theme dev)',
        url: 'http://127.0.0.1:9292',
        recommended: true
      },
      {
        kind: 'share',
        label: 'Shared preview (storefront)',
        url: 'https://cinch-theme-skgvgfmj.myshopify.com/?preview_theme_id=211501121905',
        recommended: false
      }
    ]);
  });

  it('ignores ANSI color codes', () => {
    const links = parseThemeDevLinks('\u001b[32mhttp://127.0.0.1:9292\u001b[0m');
    expect(links[0].url).toBe('http://127.0.0.1:9292');
  });

  it('attaches a URL printed on the line after its label', () => {
    const links = parseThemeDevLinks(
      'Customize your theme at the theme editor (e)\n  https://admin.shopify.com/store/x/themes/1\n'
    );
    expect(links[0]).toMatchObject({ kind: 'editor', url: 'https://admin.shopify.com/store/x/themes/1' });
  });

  it('defaults to the local link', () => {
    expect(resolveThemeDevLink(parseThemeDevLinks(SAMPLE)).kind).toBe('local');
  });

  it('resolves by kind, 1-based index, or exact URL', () => {
    const links = parseThemeDevLinks(SAMPLE);
    expect(resolveThemeDevLink(links, 'share').kind).toBe('share');
    expect(resolveThemeDevLink(links, '2').kind).toBe('share');
    expect(resolveThemeDevLink(links, links[1].url).kind).toBe('share');
  });

  it('rejects an unknown choice with the available kinds', () => {
    const links = parseThemeDevLinks(SAMPLE);
    expect(() => resolveThemeDevLink(links, 'checkout')).toThrow(/local, share/);
  });
});