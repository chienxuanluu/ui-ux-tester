const ANSI_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/g;
const LOCAL_URL_PATTERN = /https?:\/\/(?:127\.0\.0\.1|localhost):\d+/i;

/**
 * `shopify theme dev` prints both a local preview URL and a password-protected
 * share URL. QA must use the local URL so the storefront password never applies.
 */
export function parseThemeDevPreviewUrl(output: string): string | null {
  const clean = output.replace(ANSI_PATTERN, '');
  const match = clean.match(LOCAL_URL_PATTERN);
  return match ? match[0] : null;
}

/** True when a theme preview redirected to the Shopify storefront password page. */
export function isStorefrontPasswordUrl(url: string): boolean {
  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, '');
    return pathname === '/password' || pathname.endsWith('/password');
  } catch {
    return false;
  }
}