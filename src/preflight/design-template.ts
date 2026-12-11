import type { ThemeMap } from './theme-map.js';

export interface DesignTemplateElement {
  selector: string;
  label: string;
  expected: Record<string, string>;
}

export interface DesignTemplateSection {
  name: string;
  selector: string;
  sourceFile?: string;
  spacingAfter?: string;
  elements: Record<string, DesignTemplateElement>;
}

export interface DesignTemplate {
  source: 'manual';
  values: Record<string, string>;
  fallbackUsed: boolean;
  ref?: string;
  _instructions: string;
  sections: Record<string, DesignTemplateSection>;
}

function element(
  selector: string,
  label: string,
  expected: Record<string, string>
): DesignTemplateElement {
  return { selector, label, expected: { ...expected } };
}

function elements(): Record<string, DesignTemplateElement> {
  return {
    heading: element('h1, h2, h3', 'Heading', {
      fontFamily: '',
      fontSize: '',
      fontWeight: '',
      lineHeight: '',
      letterSpacing: '',
      color: ''
    }),
    body: element('p', 'Body text', {
      fontFamily: '',
      fontSize: '',
      fontWeight: '',
      lineHeight: '',
      letterSpacing: '',
      color: ''
    }),
    button: element('a.hdt-btn, button', 'Button', {
      fontFamily: '',
      fontSize: '',
      fontWeight: '',
      lineHeight: '',
      color: '',
      backgroundColor: '',
      paddingTop: '',
      paddingBottom: '',
      paddingLeft: '',
      paddingRight: '',
      borderRadius: ''
    }),
    container: element(':scope', 'Section container', {
      paddingTop: '',
      paddingBottom: '',
      paddingLeft: '',
      paddingRight: '',
      gap: ''
    })
  };
}

/**
 * Build a design-context.json scaffold from the mapped theme sections.
 * Expected values are deliberately empty; the tester/AI fills them from Figma.
 */
export function designTemplateFromMap(map: ThemeMap, figmaRef?: string): DesignTemplate {
  const sections: Record<string, DesignTemplateSection> = {};
  for (const section of map.sections) {
    sections[section.id] = {
      name: section.type,
      selector: `#shopify-section-${section.id}`,
      sourceFile: section.file,
      spacingAfter: '',
      elements: elements()
    };
  }
  return {
    source: 'manual',
    values: {},
    fallbackUsed: false,
    ref: figmaRef,
    _instructions:
      'Fill expected values from Figma (fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, color, padding, gap). Empty values are skipped. Use the Figma MCP/REST or Figma Dev Mode inspect panel.',
    sections
  };
}