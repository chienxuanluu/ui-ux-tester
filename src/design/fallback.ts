import type { DesignContext } from './compare.js';

/**
 * Fallback when Figma MCP is unavailable: screenshot export or manual measurements.
 * Marks NEEDS_REVIEW; never fabricates design values.
 */
export function fallbackDesignContext(
  screenshotPath?: string,
  manualValues?: Record<string, string>,
  ref?: string
): DesignContext {
  return {
    source: screenshotPath ? 'screenshot' : 'manual',
    values: manualValues ?? {},
    fallbackUsed: true,
    needsReview: true,
    ref,
    screenshotPath
  };
}