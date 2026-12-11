import type { DesignContext, DesignElementSpec, DesignSectionSpec } from './compare.js';
import type { ThemeMap, ThemeSectionMap } from '../preflight/theme-map.js';

export interface FigmaTextStyle {
  fontFamily?: string;
  fontWeight?: number | string;
  fontSize?: number;
  lineHeightPx?: number;
  letterSpacing?: number;
  textCase?: string;
  textAlignHorizontal?: string;
  color?: string;
}

export interface FigmaText {
  id?: string;
  name?: string;
  characters?: string;
  style?: FigmaTextStyle;
}

export interface FigmaFrameStyle {
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  itemSpacing?: number;
  cornerRadius?: number;
  backgroundColor?: string;
}

export interface FigmaExportFrame {
  id?: string;
  name: string;
  type?: string;
  bounds?: { width?: number; height?: number };
  style?: FigmaFrameStyle;
  texts?: FigmaText[];
}

export interface FigmaExport {
  source?: string;
  file?: { name?: string; key?: string };
  exportedAt?: string;
  frames: FigmaExportFrame[];
}

export interface DesignImportMapping {
  frame: string;
  sectionKey: string;
  matched: boolean;
  reason?: string;
}

export interface DesignImportResult {
  context: DesignContext & { sections: Record<string, DesignSectionSpec> };
  mapping: DesignImportMapping[];
  warnings: string[];
}

export interface ImportOptions {
  themeMap?: ThemeMap;
  ref?: string;
  /** When set, values are nested under sections[].viewports[viewport]. */
  viewport?: string;
  /** Report tab label, e.g. "Homepage desktop". */
  target?: string;
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
}

function matchSection(frameName: string, map?: ThemeMap): ThemeSectionMap | undefined {
  if (!map) return undefined;
  const target = normalizeName(frameName);
  const targetCompact = target.replace(/\s+/g, '');
  const exact = map.sections.find((section) => {
    const type = normalizeName(section.type);
    const id = normalizeName(section.id);
    return (
      type === target ||
      id === target ||
      type.replace(/\s+/g, '') === targetCompact ||
      id.replace(/\s+/g, '') === targetCompact
    );
  });
  if (exact) return exact;

  const targetTokens = new Set(target.split(' '));
  let best: ThemeSectionMap | undefined;
  let bestScore = 0;
  for (const section of map.sections) {
    const tokens = new Set(normalizeName(section.type).split(' '));
    const score = [...targetTokens].filter((token) => tokens.has(token)).length;
    if (score > bestScore) {
      best = section;
      bestScore = score;
    }
  }
  return bestScore >= 1 ? best : undefined;
}

function textCaseValue(value?: string): string | undefined {
  if (!value) return undefined;
  const upper = value.toUpperCase();
  if (upper === 'UPPER' || upper === 'UPPERCASE') return 'uppercase';
  if (upper === 'LOWER' || upper === 'LOWERCASE') return 'lowercase';
  if (upper === 'TITLE' || upper === 'TITLECASE') return 'capitalize';
  return 'none';
}

function textAlignValue(value?: string): string | undefined {
  if (!value) return undefined;
  const upper = value.toUpperCase();
  if (upper === 'LEFT') return 'left';
  if (upper === 'RIGHT') return 'right';
  if (upper === 'CENTER') return 'center';
  if (upper === 'JUSTIFIED') return 'justify';
  return undefined;
}

function textExpected(style: FigmaTextStyle, characters?: string): Record<string, string> {
  const expected: Record<string, string> = {};
  if (characters && characters.trim()) expected.text = characters.replace(/\s+/g, ' ').trim();
  if (style.fontFamily) expected.fontFamily = style.fontFamily;
  if (style.fontSize !== undefined) expected.fontSize = `${style.fontSize}px`;
  if (style.fontWeight !== undefined) expected.fontWeight = String(style.fontWeight);
  if (style.lineHeightPx !== undefined) expected.lineHeight = `${style.lineHeightPx}px`;
  if (style.letterSpacing !== undefined) expected.letterSpacing = `${style.letterSpacing}px`;
  if (style.color) expected.color = style.color;
  const transform = textCaseValue(style.textCase);
  if (transform) expected.textTransform = transform;
  const align = textAlignValue(style.textAlignHorizontal);
  if (align) expected.textAlign = align;
  return expected;
}

function textElement(
  text: FigmaText,
  selector: string,
  label: string
): DesignElementSpec | undefined {
  const expected = textExpected(text.style ?? {}, text.characters);
  if (Object.keys(expected).length === 0) return undefined;
  return { selector, label, expected };
}

function containerElement(frame: FigmaExportFrame): DesignElementSpec | undefined {
  const style = frame.style;
  if (!style) return undefined;
  const expected: Record<string, string> = {};
  if (style.paddingTop !== undefined) expected.paddingTop = `${style.paddingTop}px`;
  if (style.paddingRight !== undefined) expected.paddingRight = `${style.paddingRight}px`;
  if (style.paddingBottom !== undefined) expected.paddingBottom = `${style.paddingBottom}px`;
  if (style.paddingLeft !== undefined) expected.paddingLeft = `${style.paddingLeft}px`;
  if (style.itemSpacing !== undefined) expected.gap = `${style.itemSpacing}px`;
  if (style.cornerRadius !== undefined) expected.borderRadius = `${style.cornerRadius}px`;
  if (style.backgroundColor) expected.backgroundColor = style.backgroundColor;
  if (Object.keys(expected).length === 0) return undefined;
  return { selector: ':scope', label: 'Section container', expected };
}

function chooseTexts(texts: FigmaText[]): {
  heading?: FigmaText;
  body?: FigmaText;
  button?: FigmaText;
} {
  const styled = texts.filter((text) => text.style && Object.keys(text.style).length > 0);
  const bySize = [...styled].sort((a, b) => (b.style?.fontSize ?? 0) - (a.style?.fontSize ?? 0));
  const heading = bySize[0];
  const button = styled.find((text) =>
    /button|btn|cta|shop|buy|add to cart|discover|view all/i.test(
      `${text.name ?? ''} ${text.characters ?? ''}`
    )
  );
  const remaining = styled.filter((text) => text !== heading && text !== button);
  const body = remaining.sort(
    (a, b) => (b.characters?.length ?? 0) - (a.characters?.length ?? 0)
  )[0];
  return { heading, body, button };
}

export function mergeDesignContexts(base: DesignContext, incoming: DesignContext): DesignContext {
  const sections: Record<string, DesignSectionSpec> = { ...(base.sections ?? {}) };
  for (const [key, spec] of Object.entries(incoming.sections ?? {})) {
    const existing = sections[key];
    if (!existing) {
      sections[key] = spec;
      continue;
    }
    sections[key] = {
      ...existing,
      ...spec,
      name: spec.name ?? existing.name,
      selector: spec.selector ?? existing.selector,
      elements: { ...(existing.elements ?? {}), ...(spec.elements ?? {}) },
      viewports: { ...(existing.viewports ?? {}), ...(spec.viewports ?? {}) }
    };
  }
  return {
    ...base,
    ...incoming,
    values: { ...(base.values ?? {}), ...(incoming.values ?? {}) },
    sections
  };
}

/**
 * Convert a Figma export (from the local plugin or the REST API) into a
 * section-level design-context draft. Values are only filled from the export;
 * nothing is guessed.
 */
export function figmaExportToDesignContext(
  exported: FigmaExport,
  opts: ImportOptions = {}
): DesignImportResult {
  const sections: Record<string, DesignSectionSpec> = {};
  const mapping: DesignImportMapping[] = [];
  const warnings: string[] = [];

  for (const frame of exported.frames ?? []) {
    const matched = matchSection(frame.name, opts.themeMap);
    const sectionKey = matched?.id ?? slugify(frame.name);
    const selector = `#shopify-section-${sectionKey}`;
    const elements: Record<string, DesignElementSpec> = {};
    const chosen = chooseTexts(frame.texts ?? []);
    const heading = chosen.heading ? textElement(chosen.heading, 'h1, h2, h3', 'Heading') : undefined;
    const body = chosen.body ? textElement(chosen.body, 'p', 'Body text') : undefined;
    const button = chosen.button
      ? textElement(chosen.button, 'a.hdt-btn, button', 'Button')
      : undefined;
    const container = containerElement(frame);
    if (heading) elements.heading = heading;
    if (body) elements.body = body;
    if (button) elements.button = button;
    if (container) elements.container = container;

    sections[sectionKey] = opts.viewport
      ? {
          name: frame.name,
          selector,
          sourceFile: matched?.file,
          viewports: { [opts.viewport]: { elements, target: opts.target } }
        }
      : { name: frame.name, selector, target: opts.target, sourceFile: matched?.file, elements };
    mapping.push({
      frame: frame.name,
      sectionKey,
      matched: Boolean(matched),
      reason: matched
        ? `Matched section type "${matched.type}".`
        : 'No matching theme section type; using a slug. Rename the Figma frame or adjust the selector.'
    });
    if (!matched) {
      warnings.push(
        `Frame "${frame.name}" did not match a theme section; generated key "${sectionKey}".`
      );
    }
  }

  return {
    context: {
      source: 'figma',
      values: {},
      fallbackUsed: false,
      ref: opts.ref,
      sections
    },
    mapping,
    warnings
  };
}