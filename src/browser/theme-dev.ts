import { execa } from 'execa';
import {
  parseThemeDevLinks,
  resolveThemeDevLink,
  type ThemeDevLink
} from './theme-dev-links.js';

export interface ThemeDevSession {
  links: ThemeDevLink[];
  selected: ThemeDevLink;
  sub: any;
}

export interface StartThemeDevOptions {
  /** Link kind, 1-based index, or exact URL. Defaults to the local preview. */
  link?: string;
  /** Grace period after the first link appears, to collect the "Next steps" links. */
  collectMs?: number;
  timeoutMs?: number;
}

export function formatThemeDevLinks(links: ThemeDevLink[]): string {
  return links
    .map(
      (link, index) =>
        `  ${index + 1}. [${link.kind}] ${link.url}${link.recommended ? ' (recommended)' : ''}`
    )
    .join('\n');
}

/**
 * Run `shopify theme dev`, capture every preview link it prints, and select the
 * requested one. The caller owns `sub` and must kill it when done.
 */
export async function startThemeDev(
  environment: string,
  opts: StartThemeDevOptions = {}
): Promise<ThemeDevSession> {
  const sub = execa('shopify', ['theme', 'dev', '--environment', environment], {
    all: true,
    buffer: false,
    reject: false,
    forceKillAfterTimeout: 5000
  });
  const collectMs = opts.collectMs ?? 2000;
  const timeoutMs = opts.timeoutMs ?? 90000;

  const links = await new Promise<ThemeDevLink[]>((resolve, reject) => {
    let output = '';
    let settled = false;
    let collectTimer: NodeJS.Timeout | undefined;

    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      sub.kill();
      reject(new Error('shopify theme dev timeout'));
    }, timeoutMs);

    const cleanup = (): void => {
      clearTimeout(timeout);
      if (collectTimer) clearTimeout(collectTimer);
    };

    const finish = (): void => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        const parsed = parseThemeDevLinks(output);
        if (parsed.length === 0) {
          throw new Error('No preview links found in shopify theme dev output');
        }
        resolve(parsed);
      } catch (err) {
        sub.kill();
        reject(err);
      }
    };

    sub.all?.on('data', (chunk: Buffer) => {
      output += String(chunk);
      if (collectTimer) return;
      // Wait for the first link, then a short grace period so the "Next steps"
      // links are printed too.
      if (parseThemeDevLinks(output).length > 0) {
        collectTimer = setTimeout(finish, collectMs);
      }
    });

    sub.catch((err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    });
  });

  try {
    const selected = resolveThemeDevLink(links, opts.link);
    return { links, selected, sub };
  } catch (err) {
    sub.kill();
    await sub.catch(() => undefined);
    throw err;
  }
}