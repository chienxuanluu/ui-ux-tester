export type BrowserModule = 'built-in' | 'playwright' | 'claude-in-chrome';

export interface BrowserPolicy {
  mode: BrowserModule;
  readOnly: boolean;
  reason: string;
}

/**
 * Constitution v1.3.2 browser policy:
 * - built-in browser primary for exploration/visual review/interaction
 * - Playwright (Chromium or Chrome channel) for automated checks/parallel
 * - Claude in Chrome ONLY as read-only fallback when built-in unavailable
 * - all fallbacks read-only; external writes require approval
 */
export function resolveBrowserPolicy(opts: {
  purpose: 'exploration' | 'automation';
  builtInAvailable?: boolean;
  playwrightAvailable?: boolean;
  chromeFallbackAllowed?: boolean;
}): BrowserPolicy {
  if (opts.purpose === 'automation') {
    if (opts.playwrightAvailable !== false) {
      return { mode: 'playwright', readOnly: true, reason: 'Automated checks use Playwright' };
    }
    if (opts.chromeFallbackAllowed) {
      return { mode: 'claude-in-chrome', readOnly: true, reason: 'Playwright unavailable; Chrome read-only fallback' };
    }
    throw new Error('No browser available for automation; stop and report to tester');
  }

  if (opts.builtInAvailable !== false) {
    return { mode: 'built-in', readOnly: false, reason: 'Built-in browser for exploration/visual review' };
  }
  if (opts.chromeFallbackAllowed) {
    return { mode: 'claude-in-chrome', readOnly: true, reason: 'Built-in unavailable; Chrome read-only fallback' };
  }
  throw new Error('No browser available for exploration; stop and report to tester');
}