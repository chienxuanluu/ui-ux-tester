import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapTheme } from '../../src/preflight/theme-map.js';
import { checkPreflight } from '../../src/preflight/input-check.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const themeDir = path.join(dirname, '../fixtures/theme');

describe('theme codebase preflight', () => {
  it('parses Shopify JSON templates that start with a comment block', () => {
    const map = mapTheme(themeDir, 'home');
    expect(map.sections).toHaveLength(2);
  });

  it('maps the home template to sections, settings and blocks', () => {
    const map = mapTheme(themeDir, 'home');
    expect(map.template).toBe('index');
    expect(map.templateFile.endsWith('templates/index.json')).toBe(true);
    expect(map.sections.map((s) => s.type)).toEqual(['hero', 'featured-collection']);
    expect(map.sections[0].settings).toContain('heading');
    expect(map.sections[1].blockTypes).toContain('product');
    expect(map.themeSettings.some((s) => s.id === 'body_font')).toBe(true);
    expect(map.themeSettings.some((s) => s.id === 'body_size')).toBe(true);
  });

  it('requires preview, pages and a design source', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      pages: ['home'],
      viewports: ['desktop', 'mobile']
    });
    const codes = result.issues.map((i) => i.code);
    expect(result.ready).toBe(false);
    expect(codes).toContain('missing-preview');
    expect(codes).toContain('missing-design');
  });

  it('warns when only a Figma link is provided', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      previewUrl: 'https://example.myshopify.com/',
      pages: ['home'],
      viewports: ['desktop'],
      figmaRef: 'https://figma.com/design/x'
    });
    expect(result.issues.map((i) => i.code)).toContain('design-values-missing');
  });

  it('warns when design context has no section values', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      previewUrl: 'https://example.myshopify.com/',
      pages: ['home'],
      viewports: ['desktop'],
      designContext: {
        source: 'manual',
        values: { 'typography.body-size': '16px' }
      }
    });
    expect(result.issues.map((i) => i.code)).toContain('design-sections-missing');
  });

  it('warns when section expectations are all empty', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      previewUrl: 'https://example.myshopify.com/',
      pages: ['home'],
      viewports: ['desktop'],
      designContext: {
        source: 'manual',
        values: { 'typography.body-size': '16px' },
        sections: {
          hero: {
            name: 'Hero',
            elements: {
              heading: { selector: 'h1', expected: { fontFamily: '', fontSize: '' } }
            }
          }
        }
      }
    });
    expect(result.issues.map((i) => i.code)).toContain('design-values-empty');
  });

  it('recognizes section-level typography and mobile viewport values', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      previewUrl: 'https://example.myshopify.com/',
      pages: ['home'],
      viewports: ['desktop', 'mobile'],
      designContext: {
        source: 'figma',
        values: {},
        sections: {
          hero: {
            name: 'Hero',
            selector: '#shopify-section-hero',
            elements: {
              heading: { selector: 'h1', expected: { fontFamily: 'Assistant' } }
            },
            viewports: {
              mobile: {
                elements: { heading: { selector: 'h1', expected: { fontSize: '20px' } } }
              }
            }
          }
        }
      }
    });
    const codes = result.issues.map((i) => i.code);
    expect(codes).not.toContain('typography-values-missing');
    expect(codes).not.toContain('mobile-design-missing');
    expect(codes).not.toContain('design-sections-missing');
  });

  it('warns when mobile is requested without mobile design evidence', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      previewUrl: 'https://example.myshopify.com/',
      pages: ['home'],
      viewports: ['desktop', 'mobile'],
      figmaRef: 'https://figma.com/design/x',
      designContext: {
        source: 'screenshot',
        fallbackUsed: true,
        values: {},
        screenshotPath: '/tmp/home-desktop.png'
      }
    });
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain('mobile-design-missing');
    expect(codes).toContain('typography-values-missing');
  });

  it('is ready when preview, design values and mobile evidence are present', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      previewUrl: 'https://example.myshopify.com/',
      pages: ['home'],
      viewports: ['desktop', 'mobile'],
      figmaRef: 'https://figma.com/design/x',
      designContext: {
        source: 'figma',
        fallbackUsed: false,
        values: {
          'typography.body-size': '16px',
          'typography.font-family': 'Assistant',
          'spacing.container-padding': '24px'
        },
        screenshotPath: '/tmp/home-mobile-390.png'
      }
    });
    expect(result.issues.filter((i) => i.severity === 'error')).toHaveLength(0);
    expect(result.ready).toBe(true);
  });

  it('warns when an environment has no storefront password', () => {
    const map = mapTheme(themeDir, 'home');
    const result = checkPreflight({
      map,
      environment: 'qa',
      pages: ['home'],
      viewports: ['desktop'],
      designContext: { source: 'manual', values: { 'typography.body-size': '16px' } }
    });
    expect(result.issues.map((i) => i.code)).toContain('store-password-missing');
  });
});