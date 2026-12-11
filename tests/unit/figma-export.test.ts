import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapTheme } from '../../src/preflight/theme-map.js';
import {
  figmaExportToDesignContext,
  mergeDesignContexts,
  type FigmaExport
} from '../../src/design/figma-export.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const themeDir = path.join(dirname, '../fixtures/theme');
const themeMap = mapTheme(themeDir, 'home');

const exported: FigmaExport = {
  source: 'figma-plugin',
  file: { name: 'Demo file', key: 'abc' },
  exportedAt: '2026-12-10T00:00:00.000Z',
  frames: [
    {
      id: '1:1',
      name: 'Hero',
      type: 'FRAME',
      bounds: { width: 1440, height: 800 },
      style: {
        paddingTop: 80,
        paddingRight: 64,
        paddingBottom: 80,
        paddingLeft: 64,
        itemSpacing: 24,
        backgroundColor: '#ffffff'
      },
      texts: [
        {
          id: '1:2',
          name: 'Heading',
          characters: 'Welcome',
          style: {
            fontFamily: 'Assistant',
            fontWeight: 600,
            fontSize: 48,
            lineHeightPx: 57.6,
            letterSpacing: 0,
            color: '#111111',
            textAlignHorizontal: 'LEFT'
          }
        },
        {
          id: '1:3',
          name: 'Body',
          characters: 'A longer body copy that explains the offer.',
          style: {
            fontFamily: 'Assistant',
            fontWeight: 400,
            fontSize: 16,
            lineHeightPx: 24,
            letterSpacing: 0,
            color: '#333333'
          }
        },
        {
          id: '1:4',
          name: 'Button label',
          characters: 'Shop now',
          style: {
            fontFamily: 'Assistant',
            fontWeight: 600,
            fontSize: 14,
            lineHeightPx: 20,
            letterSpacing: 0,
            color: '#ffffff'
          }
        }
      ]
    },
    {
      id: '2:1',
      name: 'Featured collection',
      type: 'FRAME',
      style: { paddingTop: 64, paddingBottom: 64, itemSpacing: 16 },
      texts: [
        {
          id: '2:2',
          name: 'Title',
          characters: 'Featured',
          style: { fontFamily: 'Assistant', fontWeight: 700, fontSize: 32, lineHeightPx: 40, color: '#000000' }
        }
      ]
    },
    {
      id: '3:1',
      name: 'Mystery block',
      type: 'FRAME',
      texts: [
        {
          id: '3:2',
          name: 'Text',
          characters: 'Unknown',
          style: { fontFamily: 'Inter', fontWeight: 400, fontSize: 14, lineHeightPx: 20, color: '#000000' }
        }
      ]
    }
  ]
};

describe('Figma export to design context', () => {
  it('maps frames to Shopify sections and fills typography/spacing values', () => {
    const result = figmaExportToDesignContext(exported, {
      themeMap,
      ref: 'figma://file/node',
      target: 'Homepage desktop'
    });
    expect(result.context.sections.hero.selector).toBe('#shopify-section-hero');
    expect(result.context.sections.hero.target).toBe('Homepage desktop');
    expect(result.context.sections.hero.sourceFile).toBe('sections/hero.liquid');
    expect(result.context.sections.hero.elements.heading.expected).toMatchObject({
      text: 'Welcome',
      fontFamily: 'Assistant',
      fontSize: '48px',
      fontWeight: '600',
      lineHeight: '57.6px',
      color: '#111111'
    });
    expect(result.context.sections.hero.elements.button.expected.fontSize).toBe('14px');
    expect(result.context.sections.hero.elements.container.expected).toMatchObject({
      paddingTop: '80px',
      paddingBottom: '80px',
      gap: '24px'
    });
    expect(result.context.sections.featured.elements.heading.expected.fontWeight).toBe('700');
  });

  it('reports unmatched frames instead of pretending they matched', () => {
    const result = figmaExportToDesignContext(exported, { themeMap });
    const mystery = result.mapping.find((m) => m.frame === 'Mystery block');
    expect(mystery?.matched).toBe(false);
    expect(result.context.sections['mystery-block']).toBeDefined();
    expect(result.warnings.join(' ')).toContain('Mystery block');
  });

  it('does not fabricate values when the export has no text styles', () => {
    const result = figmaExportToDesignContext(
      { frames: [{ id: '1', name: 'Hero', type: 'FRAME' }] },
      { themeMap }
    );
    expect(result.context.sections.hero.elements.heading).toBeUndefined();
  });

  it('merges desktop and mobile viewport contexts for the same section', () => {
    const base = {
      source: 'figma' as const,
      values: {},
      fallbackUsed: false,
      sections: {
        hero: {
          name: 'Hero',
          selector: '#shopify-section-hero',
          viewports: {
            desktop: {
              elements: { heading: { selector: 'h1', expected: { fontSize: '48px' } } }
            }
          }
        }
      }
    };
    const incoming = {
      source: 'figma' as const,
      values: {},
      fallbackUsed: false,
      sections: {
        hero: {
          name: 'Hero',
          selector: '#shopify-section-hero',
          viewports: {
            mobile: {
              elements: { heading: { selector: 'h1', expected: { fontSize: '20px' } } }
            }
          }
        }
      }
    };
    const merged = mergeDesignContexts(base, incoming);
    expect(merged.sections?.hero.viewports?.desktop.elements.heading.expected.fontSize).toBe('48px');
    expect(merged.sections?.hero.viewports?.mobile.elements.heading.expected.fontSize).toBe('20px');
  });
});