import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapTheme } from '../../src/preflight/theme-map.js';
import { designTemplateFromMap } from '../../src/preflight/design-template.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const themeDir = path.join(dirname, '../fixtures/theme');

describe('design context template', () => {
  it('creates a fillable section template from the mapped theme', () => {
    const template = designTemplateFromMap(mapTheme(themeDir, 'home'), 'figma://file/node');
    expect(template.ref).toBe('figma://file/node');
    expect(template.sections.hero.selector).toBe('#shopify-section-hero');
    expect(template.sections.hero.elements.heading.selector).toContain('h1');
    expect(template.sections.hero.elements.heading.expected.fontFamily).toBe('');
    expect(template.sections.featured.elements.button.expected.paddingTop).toBe('');
  });
});