import type { Locator, Page } from 'playwright';
import type { CheckResult, Severity, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';
import type { DesignContext, DesignElementSpec, DesignSectionSpec } from './compare.js';

export interface DesignParitySection {
  key: string;
  name: string;
  selector?: string;
  matched: number;
  total: number;
  score?: number;
  diffs: CheckResult[];
}

export interface DesignParityOutput {
  results: CheckResult[];
  sections: DesignParitySection[];
}

const NUMERIC_TOLERANCE: Record<string, number> = {
  fontSize: 0.5,
  letterSpacing: 0.5,
  lineHeight: 1,
  paddingTop: 2,
  paddingRight: 2,
  paddingBottom: 2,
  paddingLeft: 2,
  marginTop: 2,
  marginRight: 2,
  marginBottom: 2,
  marginLeft: 2,
  gap: 2,
  width: 2,
  height: 2,
  borderRadius: 1
};

function px(value: unknown): number | undefined {
  const match = String(value ?? '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : undefined;
}

function normalizeColor(value: string): string {
  const text = value.trim().toLowerCase();
  const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`;
  }
  const rgb = text.match(/rgba?\(([^)]+)\)/);
  if (rgb) {
    const parts = rgb[1].split(',').map((part) => Math.round(parseFloat(part.trim())));
    return `rgb(${parts[0]}, ${parts[1]}, ${parts[2]})`;
  }
  return text;
}

function fontWeightNumber(value: string): number | undefined {
  const lower = value.trim().toLowerCase();
  if (lower === 'normal') return 400;
  if (lower === 'bold') return 700;
  const number = Number(lower);
  return Number.isFinite(number) ? number : undefined;
}

function compareProperty(
  property: string,
  expected: string | number,
  actual: string | undefined,
  styles: Record<string, string>,
  tolerance?: number
): { supported: boolean; match: boolean; expectedText: string; actualText: string; delta?: number } {
  const expectedText = String(expected);
  const actualText = String(actual ?? '');
  if (actual === undefined) {
    return { supported: false, match: false, expectedText, actualText: 'not measured' };
  }

  if (property === 'fontFamily') {
    const e = expectedText.toLowerCase().replace(/["']/g, '').split(',')[0].trim();
    const a = actualText.toLowerCase().replace(/["']/g, '').split(',')[0].trim();
    return { supported: true, match: a.includes(e) || e.includes(a), expectedText, actualText };
  }

  if (property === 'fontWeight') {
    const e = fontWeightNumber(expectedText);
    const a = fontWeightNumber(actualText);
    return {
      supported: true,
      match: e !== undefined && a !== undefined && Math.abs(e - a) <= 1,
      expectedText,
      actualText,
      delta: e !== undefined && a !== undefined ? Math.abs(e - a) : undefined
    };
  }

  if (property === 'color' || property === 'backgroundColor') {
    const e = normalizeColor(expectedText);
    const a = normalizeColor(actualText);
    return { supported: true, match: e === a, expectedText, actualText };
  }

  if (property === 'lineHeight') {
    const fontSize = px(styles.fontSize) ?? 0;
    const expectedNumber = Number(expectedText);
    const expectedPx = /^[0-9.]+$/.test(expectedText) && expectedNumber <= 3
      ? expectedNumber * fontSize
      : px(expectedText);
    const actualPx = actualText === 'normal' ? fontSize * 1.2 : px(actualText);
    const tol = tolerance ?? NUMERIC_TOLERANCE.lineHeight;
    const match = expectedPx !== undefined && actualPx !== undefined && Math.abs(expectedPx - actualPx) <= tol;
    return {
      supported: true,
      match,
      expectedText,
      actualText,
      delta: expectedPx !== undefined && actualPx !== undefined ? Math.abs(expectedPx - actualPx) : undefined
    };
  }

  if (property === 'textTransform' || property === 'textAlign') {
    let a = actualText.toLowerCase();
    if (property === 'textAlign') {
      if (a === 'start') a = 'left';
      if (a === 'end') a = 'right';
    }
    return { supported: true, match: a === expectedText.toLowerCase(), expectedText, actualText };
  }

  const toleranceValue = tolerance ?? NUMERIC_TOLERANCE[property];
  if (toleranceValue !== undefined) {
    const e = px(expectedText);
    const a = px(actualText);
    return {
      supported: true,
      match: e !== undefined && a !== undefined && Math.abs(e - a) <= toleranceValue,
      expectedText,
      actualText,
      delta: e !== undefined && a !== undefined ? Math.abs(e - a) : undefined
    };
  }

  return { supported: true, match: actualText.toLowerCase() === expectedText.toLowerCase(), expectedText, actualText };
}

async function measureElement(element: Locator): Promise<Record<string, string>> {
  return element.evaluate((node) => {
    const el = node as HTMLElement;
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const gap = cs.gap && cs.gap !== 'normal' ? cs.gap : '0px';
    return {
      fontFamily: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      letterSpacing: cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing,
      color: cs.color,
      backgroundColor: cs.backgroundColor,
      textTransform: cs.textTransform,
      textAlign: cs.textAlign,
      paddingTop: cs.paddingTop,
      paddingRight: cs.paddingRight,
      paddingBottom: cs.paddingBottom,
      paddingLeft: cs.paddingLeft,
      marginTop: cs.marginTop,
      marginRight: cs.marginRight,
      marginBottom: cs.marginBottom,
      marginLeft: cs.marginLeft,
      gap,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      borderRadius: cs.borderRadius
    };
  });
}

function severityFor(property: string): Severity {
  if (property === 'width' || property === 'height' || property === 'borderRadius') return 'minor';
  return 'major';
}

async function resolveSectionSelector(
  page: Page,
  key: string,
  spec: DesignSectionSpec
): Promise<string | undefined> {
  if (spec.selector) return spec.selector;
  const escaped = key.replace(/"/g, '\\"');
  const candidates = [
    `#shopify-section-${escaped}`,
    `[id$="${escaped}"]`,
    `[id*="${escaped}"]`,
    `[data-section-id="${escaped}"]`,
    `[data-section-type="${escaped}"]`,
    `#${escaped}`
  ];
  for (const selector of candidates) {
    try {
      if ((await page.locator(selector).count()) > 0) return selector;
    } catch {
      // Invalid selector for this key; try the next candidate.
    }
  }
  return undefined;
}

/**
 * Compare live section/element computed styles against expected design values.
 * No design values means no parity result: this function never fabricates them.
 */
export async function checkDesignParity(
  page: Page,
  pageId: string,
  viewport: Viewport,
  design: DesignContext
): Promise<DesignParityOutput> {
  const results: CheckResult[] = [];
  const sections: DesignParitySection[] = [];
  const specs = design.sections ?? {};

  for (const [sectionKey, spec] of Object.entries(specs)) {
    const sectionName = spec.name ?? sectionKey;
    const sectionSelector = await resolveSectionSelector(page, sectionKey, spec);
    if (!sectionSelector) {
      results.push({
        id: `${pageId}-design-${sectionKey}-section`,
        checkId: `perfect-pixel.design.${sectionKey}`,
        pageId,
        status: 'unknown',
        title: `${sectionName}: section not found`,
        expected: sectionKey,
        actual: 'section not found',
        evidence: [
          makeEvidence(
            'computed',
            {
              section: sectionKey,
              sectionName,
              sectionSelector: spec.selector,
              viewport: viewport.name,
              property: 'section'
            },
            { viewport }
          )
        ],
        standardRef: design.ref ?? 'design-context',
        severity: 'major'
      });
      sections.push({ key: sectionKey, name: sectionName, selector: spec.selector, matched: 0, total: 0, diffs: [] });
      continue;
    }

    const section = page.locator(sectionSelector).first();
    const sectionResults: CheckResult[] = [];
    const elements = spec.viewports?.[viewport.name]?.elements ?? spec.elements ?? {};

    for (const [elementKey, elementSpec] of Object.entries(elements)) {
      const elementLabel = elementSpec.label ?? elementKey;
      const element = section.locator(elementSpec.selector).first();
      const expectedProperties = Object.entries(elementSpec.expected ?? {}).filter(
        ([, expected]) => String(expected ?? '').trim() !== ''
      );
      if ((await element.count()) === 0) {
        for (const [property, expected] of expectedProperties) {
          sectionResults.push({
            id: `${pageId}-design-${sectionKey}-${elementKey}-${property}`,
            checkId: `perfect-pixel.design.${sectionKey}`,
            pageId,
            status: 'unknown',
            title: `${sectionName}: ${elementLabel} ${property} not measured`,
            expected: String(expected),
            actual: 'element not found',
            evidence: [
              makeEvidence(
                'computed',
                {
                  section: sectionKey,
                  sectionName,
                  element: elementKey,
                  elementLabel,
                  selector: `${sectionSelector} ${elementSpec.selector}`,
                  viewport: viewport.name,
                  property,
                  expected: String(expected),
                  actual: 'element not found'
                },
                { viewport }
              )
            ],
            standardRef: design.ref ?? 'design-context',
            severity: severityFor(property)
          });
        }
        continue;
      }

      const styles = await measureElement(element);
      for (const [property, expected] of expectedProperties) {
        const actual = styles[property];
        const cmp = compareProperty(property, expected, actual, styles, elementSpec.tolerance?.[property]);
        sectionResults.push({
          id: `${pageId}-design-${sectionKey}-${elementKey}-${property}`,
          checkId: `perfect-pixel.design.${sectionKey}`,
          pageId,
          status: cmp.supported ? (cmp.match ? 'pass' : 'fail') : 'unknown',
          title: `${sectionName}: ${elementLabel} ${property}`,
          expected: cmp.expectedText,
          actual: cmp.actualText,
          evidence: [
            makeEvidence(
              'computed',
              {
                section: sectionKey,
                sectionName,
                element: elementKey,
                elementLabel,
                componentKey: `${sectionKey} > ${elementKey}`,
                selector: `${sectionSelector} ${elementSpec.selector}`,
                viewport: viewport.name,
                property,
                expected: cmp.expectedText,
                actual: cmp.actualText,
                delta: cmp.delta,
                match: cmp.match
              },
              { viewport }
            )
          ],
          standardRef: design.ref ?? 'design-context',
          severity: severityFor(property)
        });
      }
    }

    const judged = sectionResults.filter((r) => r.status === 'pass' || r.status === 'fail');
    const matched = judged.filter((r) => r.status === 'pass').length;
    const diffs = judged.filter((r) => r.status === 'fail');
    sections.push({
      key: sectionKey,
      name: sectionName,
      selector: sectionSelector,
      matched,
      total: judged.length,
      score: judged.length ? Math.round((matched / judged.length) * 100) : undefined,
      diffs
    });
    results.push(...sectionResults);
  }

  return { results, sections };
}