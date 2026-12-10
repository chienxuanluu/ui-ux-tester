const ANSI_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/g;
const URL_PATTERN = /https?:\/\/[^\s]+/g;
const LOCAL_URL_PATTERN = /^https?:\/\/(?:127\.0\.0\.1|localhost):\d+/i;

export type ThemeDevLinkKind = 'local' | 'share' | 'editor' | 'gift-cards' | 'other';

export interface ThemeDevLink {
  kind: ThemeDevLinkKind;
  label: string;
  url: string;
  recommended: boolean;
}

const LABELS: Record<ThemeDevLinkKind, string> = {
  local: 'Local preview (theme dev)',
  share: 'Shared preview (storefront)',
  editor: 'Theme editor (admin)',
  'gift-cards': 'Gift cards preview',
  other: 'Other link'
};

const LABEL_NEEDLES: Array<{ kind: ThemeDevLinkKind; needle: string }> = [
  { kind: 'share', needle: 'share your theme preview' },
  { kind: 'editor', needle: 'theme editor' },
  { kind: 'gift-cards', needle: 'gift card' },
  { kind: 'local', needle: 'preview your theme' }
];

function kindFromUrl(url: string): ThemeDevLinkKind | undefined {
  if (LOCAL_URL_PATTERN.test(url)) return 'local';
  if (url.includes('preview_theme_id')) return 'share';
  if (url.includes('admin.shopify.com')) return 'editor';
  if (url.includes('gift_card')) return 'gift-cards';
  return undefined;
}

function kindFromLine(line: string, url: string): ThemeDevLinkKind | undefined {
  const lower = line.toLowerCase();
  for (const { kind, needle } of LABEL_NEEDLES) {
    if (lower.includes(needle)) return kind;
  }
  return kindFromUrl(url);
}

/**
 * Parse the links printed by `shopify theme dev` (local preview, shared preview,
 * theme editor, gift cards). The local link is recommended for automated QA.
 */
export function parseThemeDevLinks(output: string): ThemeDevLink[] {
  const clean = output.replace(ANSI_PATTERN, '');
  const links: ThemeDevLink[] = [];
  const seen = new Set<string>();
  let pendingKind: ThemeDevLinkKind | undefined;

  const add = (kind: ThemeDevLinkKind, rawUrl: string): void => {
    const url = rawUrl.replace(/[),.;]+$/, '');
    if (!url || seen.has(url)) return;
    seen.add(url);
    links.push({ kind, label: LABELS[kind], url, recommended: kind === 'local' });
  };

  for (const rawLine of clean.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const urls = line.match(URL_PATTERN) ?? [];
    const labelKind = kindFromLine(line, urls[0] ?? '');
    if (labelKind) pendingKind = labelKind;

    if (urls.length > 0) {
      for (const url of urls) {
        add(labelKind ?? pendingKind ?? kindFromUrl(url) ?? 'other', url);
      }
      pendingKind = undefined;
    }
  }

  return links;
}

function available(links: ThemeDevLink[]): string {
  return links.map((link) => link.kind).join(', ');
}

/** Pick a link by kind, 1-based index, or exact URL; default to the local link. */
export function resolveThemeDevLink(links: ThemeDevLink[], choice?: string): ThemeDevLink {
  if (links.length === 0) throw new Error('No preview links found in shopify theme dev output');

  if (!choice) {
    const local = links.find((link) => link.kind === 'local');
    if (local) return local;
    throw new Error(`No local preview link found. Available: ${available(links)}`);
  }

  const value = choice.trim();
  const byKind = links.find((link) => link.kind === value.toLowerCase());
  if (byKind) return byKind;

  const index = Number(value);
  if (Number.isInteger(index) && index >= 1 && index <= links.length) {
    return links[index - 1];
  }

  const byUrl = links.find((link) => link.url === value);
  if (byUrl) return byUrl;

  throw new Error(`Unknown preview link "${choice}". Available: ${available(links)}`);
}