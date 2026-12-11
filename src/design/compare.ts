export interface DesignElementSpec {
  selector: string;
  label?: string;
  expected: Record<string, string | number>;
  tolerance?: Record<string, number>;
}

export interface DesignSectionSpec {
  name?: string;
  selector?: string;
  screenshotPath?: string;
  /** Group label used by the report tabs, e.g. "Homepage desktop", "Typography". */
  target?: string;
  /** Read-only reference to the theme file that renders this section. */
  sourceFile?: string;
  /** Expected vertical gap to the next Shopify section, e.g. "100px". */
  spacingAfter?: string | number;
  elements?: Record<string, DesignElementSpec>;
  /** Per-viewport expectations; takes precedence over `elements`. */
  viewports?: Record<
    string,
    {
      elements: Record<string, DesignElementSpec>;
      spacingAfter?: string | number;
      /** Report tab label for this viewport, e.g. "Homepage desktop". */
      target?: string;
      /** Per-viewport Figma frame screenshot. */
      screenshotPath?: string;
    }
  >;
}

export interface DesignContext {
  source: 'figma' | 'screenshot' | 'manual' | 'none';
  values: Record<string, string>;
  fallbackUsed: boolean;
  needsReview?: boolean;
  ref?: string;
  /** Path to a design/Figma frame screenshot for side-by-side comparison. */
  screenshotPath?: string;
  /** Section-level expected values for 1:1 design parity. */
  sections?: Record<string, DesignSectionSpec>;
}

export const DEFAULT_TOLERANCE = { px: 2, fontSizePx: 0.5, lineHeightRatio: 0.05, colorDeltaE: 2.0 };

function num(value: string): number {
  return parseFloat(String(value).replace(/[^0-9.-]/g, '')) || 0;
}

export function compareValue(
  checkId: string,
  measured: string,
  design: DesignContext,
  tolerancePx = DEFAULT_TOLERANCE.px
): { hasDesign: boolean; match: boolean; expected?: string; actual: string } {
  const expected = design.values[checkId];
  if (expected === undefined) {
    return { hasDesign: false, match: true, actual: measured };
  }
  const tol = checkId.startsWith('typography.') ? DEFAULT_TOLERANCE.fontSizePx : tolerancePx;
  const match = Math.abs(num(measured) - num(expected)) <= tol;
  return { hasDesign: true, match, expected, actual: measured };
}