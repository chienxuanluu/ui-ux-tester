import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from 'playwright';
import type { CheckResult, Evidence, Severity, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';
import {
  clearMeasureOverlays,
  drawGap,
  scrollGapIntoView
} from '../browser/measure-overlay.js';
import type { DesignContext, DesignElementSpec, DesignSectionSpec } from './compare.js';

export interface DesignParitySection {
  key: string;
  name: string;
  selector?: string;
  target?: string;
  sourceFile?: string;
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
  borderRadius: 1,
  spacingAfter: 2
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

  if (property === 'text') {
    const normalize = (value: string): string => value.replace(/\s+/g, ' ').trim();
    return {
      supported: true,
      match: normalize(expectedText) === normalize(actualText),
      expectedText,
      actualText
    };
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
      text: ((el.innerText || el.textContent || '') as string).replace(/\s+/g, ' ').trim().slice(0, 160),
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

export function severityFor(property: string, delta?: number): Severity {
  if (property === 'width' || property === 'height' || property === 'borderRadius') return 'minor';
  if (delta === undefined || !Number.isFinite(delta)) return 'major';
  const abs = Math.abs(delta);
  const typography = new Set([
    'fontSize',
    'letterSpacing',
    'lineHeight',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft'
  ]);
  const spacing = new Set([
    'marginTop',
    'marginRight',
    'marginBottom',
    'marginLeft',
    'gap',
    'spacingAfter'
  ]);
  if (typography.has(property) && abs <= 1) return 'minor';
  if (spacing.has(property) && abs <= 2) return 'minor';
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

async function sectionGap(
  section: Locator
): Promise<{ gap: number; nextSelector?: string } | undefined> {
  return section.evaluate((el) => {
    const sections = Array.from(
      document.querySelectorAll('[id^="shopify-section-"],[data-section-id]')
    );
    const index = sections.indexOf(el);
    const next = index >= 0 ? sections[index + 1] : null;
    if (!next) return undefined;
    const a = el.getBoundingClientRect();
    const b = next.getBoundingClientRect();
    const nextSelector = next.id
      ? `#${CSS.escape(next.id)}`
      : next.getAttribute('data-section-id')
        ? `[data-section-id="${next.getAttribute('data-section-id')!.replace(/"/g, '\\"')}"]`
        : undefined;
    return { gap: Math.max(0, Math.round(b.top - a.bottom)), nextSelector };
  });
}

/**
 * Compare live section/element computed styles against expected design values.
 * No design values means no parity result: this function never fabricates them.
 */
export async function checkDesignParity(
  page: Page,
  pageId: string,
  viewport: Viewport,
  design: DesignContext,
  opts: { evidenceDir?: string } = {}
): Promise<DesignParityOutput> {
  const results: CheckResult[] = [];
  const sections: DesignParitySection[] = [];
  const specs = design.sections ?? {};

  for (const [sectionKey, spec] of Object.entries(specs)) {
    const sectionName = spec.name ?? sectionKey;
    const target =
      spec.viewports?.[viewport.name]?.target ?? spec.target ?? `${pageId} ${viewport.name}`;
    const sourceFile = spec.sourceFile;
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
              target,
              sourceFile,
              viewport: viewport.name,
              property: 'section'
            },
            { viewport }
          )
        ],
        standardRef: design.ref ?? 'design-context',
        severity: 'major'
      });
      sections.push({
        key: sectionKey,
        name: sectionName,
        selector: spec.selector,
        target,
        sourceFile,
        matched: 0,
        total: 0,
        diffs: []
      });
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
                  target,
                  sourceFile,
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
      const text = styles.text ?? '';
      const textSnippet = text ? ` "${text.slice(0, 60)}"` : '';
      for (const [property, expected] of expectedProperties) {
        const actual = styles[property];
        const cmp = compareProperty(property, expected, actual, styles, elementSpec.tolerance?.[property]);
        sectionResults.push({
          id: `${pageId}-design-${sectionKey}-${elementKey}-${property}`,
          checkId: `perfect-pixel.design.${sectionKey}`,
          pageId,
          status: cmp.supported ? (cmp.match ? 'pass' : 'fail') : 'unknown',
          title: `${sectionName}: ${elementLabel}${textSnippet} ${property}`,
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
                target,
                sourceFile,
                viewport: viewport.name,
                property,
                text,
                expected: cmp.expectedText,
                actual: cmp.actualText,
                delta: cmp.delta,
                match: cmp.match
              },
              { viewport }
            )
          ],
          standardRef: design.ref ?? 'design-context',
          severity: severityFor(property, cmp.delta)
        });
      }
    }

    const spacingExpected =
      spec.viewports?.[viewport.name]?.spacingAfter ?? spec.spacingAfter;
    if (spacingExpected !== undefined && String(spacingExpected).trim() !== '') {
      const measured = await sectionGap(section);
      if (!measured) {
        sectionResults.push({
          id: `${pageId}-design-${sectionKey}-spacingAfter`,
          checkId: `perfect-pixel.design.${sectionKey}`,
          pageId,
          status: 'unknown',
          title: `${sectionName}: spacing to next section not measured`,
          expected: String(spacingExpected),
          actual: 'next section not found',
          evidence: [
            makeEvidence(
              'computed',
              {
                section: sectionKey,
                sectionName,
                target,
                sourceFile,
                viewport: viewport.name,
                property: 'spacingAfter',
                expected: String(spacingExpected),
                actual: 'next section not found'
              },
              { viewport }
            )
          ],
          standardRef: design.ref ?? 'design-context',
          severity: 'major'
        });
      } else {
        const { gap, nextSelector } = measured;
        const actual = `${gap}px`;
        const cmp = compareProperty('spacingAfter', spacingExpected, actual, {});
        const spacingResult: CheckResult = {
          id: `${pageId}-design-${sectionKey}-spacingAfter`,
          checkId: `perfect-pixel.design.${sectionKey}`,
          pageId,
          status: cmp.match ? 'pass' : 'fail',
          title: `${sectionName}: spacing to next section`,
          expected: cmp.expectedText,
          actual: cmp.actualText,
          evidence: [
            makeEvidence(
              'computed',
              {
                section: sectionKey,
                sectionName,
                target,
                sourceFile,
                viewport: viewport.name,
                property: 'spacingAfter',
                expected: cmp.expectedText,
                actual: cmp.actualText,
                delta: cmp.delta,
                match: cmp.match
              },
              { viewport }
            )
          ],
          standardRef: design.ref ?? 'design-context',
          severity: severityFor('spacingAfter', cmp.delta)
        };

        if (opts.evidenceDir && nextSelector) {
          fs.mkdirSync(opts.evidenceDir, { recursive: true });
          const safeKey = sectionKey.replace(/[^a-z0-9._-]+/gi, '-');
          const spacingPath = path.join(
            opts.evidenceDir,
            `design-spacing-${pageId}-${safeKey}-${viewport.name}.png`
          );
          const label = `gap ${actual} · expected ${cmp.expectedText}${
            cmp.delta !== undefined ? ` · Δ${Math.round(cmp.delta)}` : ''
          }`;
          try {
            await scrollGapIntoView(page, sectionSelector);
            await drawGap(page, sectionSelector, nextSelector, label);
            await page.screenshot({ path: spacingPath });
            spacingResult.evidence?.push(
              makeEvidence(
                'screenshot',
                {
                  kind: 'section-spacing',
                  section: sectionKey,
                  sectionName,
                  target,
                  sourceFile,
                  viewport: viewport.name,
                  property: 'spacingAfter',
                  expected: cmp.expectedText,
                  actual: cmp.actualText,
                  delta: cmp.delta,
                  match: cmp.match
                },
                { viewport, path: spacingPath }
              )
            );
          } catch {
            // Keep the numeric measurement even if the ruler screenshot fails.
          } finally {
            await clearMeasureOverlays(page);
          }
        }
        sectionResults.push(spacingResult);
      }
    }

    if (opts.evidenceDir) {
      fs.mkdirSync(opts.evidenceDir, { recursive: true });
      const safeKey = sectionKey.replace(/[^a-z0-9._-]+/gi, '-');
      const livePath = path.join(
        opts.evidenceDir,
        `design-section-${pageId}-${safeKey}-${viewport.name}.png`
      );
      const liveOk = await section
        .screenshot({ path: livePath, timeout: 5000 })
        .then(() => true)
        .catch(() => false);
      let designPath: string | undefined;
      const designScreenshot =
        spec.viewports?.[viewport.name]?.screenshotPath ?? spec.screenshotPath;
      if (designScreenshot && fs.existsSync(designScreenshot)) {
        designPath = path.join(
          opts.evidenceDir,
          `design-section-${pageId}-${safeKey}-${viewport.name}-design.png`
        );
        fs.copyFileSync(designScreenshot, designPath);
      }
      const sectionEvidence: Evidence[] = [];
      if (liveOk) {
        sectionEvidence.push(
          makeEvidence(
            'screenshot',
            { kind: 'section-live', section: sectionKey, sectionName, target, sourceFile, viewport: viewport.name },
            { viewport, path: livePath }
          )
        );
      }
      if (designPath && fs.existsSync(designPath)) {
        sectionEvidence.push(
          makeEvidence(
            'screenshot',
            { kind: 'section-design', section: sectionKey, sectionName, target, sourceFile, viewport: viewport.name },
            { viewport, path: designPath }
          )
        );
      }
      if (sectionEvidence.length > 0) {
        if (sectionResults[0]) {
          sectionResults[0].evidence = [
            ...(sectionResults[0].evidence ?? []),
            ...sectionEvidence
          ];
        } else {
          sectionResults.push({
            id: `${pageId}-design-${sectionKey}-screenshot`,
            checkId: `perfect-pixel.design.${sectionKey}`,
            pageId,
            status: 'unknown',
            title: `${sectionName}: section screenshot`,
            expected: '',
            actual: '',
            evidence: sectionEvidence,
            standardRef: design.ref ?? 'design-context',
            severity: 'minor'
          });
        }
      }
    }

    const judged = sectionResults.filter((r) => r.status === 'pass' || r.status === 'fail');
    const matched = judged.filter((r) => r.status === 'pass').length;
    const diffs = judged.filter((r) => r.status === 'fail');
    sections.push({
      key: sectionKey,
      name: sectionName,
      selector: sectionSelector,
      target,
      sourceFile,
      matched,
      total: judged.length,
      score: judged.length ? Math.round((matched / judged.length) * 100) : undefined,
      diffs
    });
    results.push(...sectionResults);
  }

  return { results, sections };
}