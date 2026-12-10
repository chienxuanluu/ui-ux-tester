/**
 * Resolve the browser engine from CLI flags.
 * `--browser` wins over the legacy `--channel` alias; a profile implies Chrome.
 * Returning undefined lets resolveLaunchOptions apply the Chromium default.
 */
export function resolveBrowserChannel(opts: {
  browser?: string;
  channel?: string;
  profile?: string;
}): string | undefined {
  return opts.browser ?? opts.channel ?? (opts.profile ? 'chrome' : undefined);
}