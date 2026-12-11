import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import type { Viewport } from '../types/domain.js';
import { resolveProfile, type BrowserChannel } from './profile.js';
import { isStorefrontPasswordUrl } from './theme-dev-url.js';

export interface LaunchOptions {
  headless?: boolean;
  channel?: BrowserChannel;
  profile?: string;
}

export interface BrowserLaunchRequest {
  headed?: boolean;
  channel?: string;
  profile?: string;
}

export interface BrowserSession {
  browser: Browser;
  persistentContext?: BrowserContext;
  close(): Promise<void>;
}

export interface PageHandle {
  context: BrowserContext;
  page: Page;
  close(): Promise<void>;
}

export type BrowserInput = Browser | BrowserSession;

/** Translate CLI-facing flags into Playwright launch options. */
export function resolveLaunchOptions(input: BrowserLaunchRequest = {}): LaunchOptions {
  const channel = input.channel ?? 'chromium';
  if (channel !== 'chromium' && channel !== 'chrome') {
    throw new Error(`Unsupported browser channel "${channel}"; use chromium or chrome`);
  }
  if (input.profile !== undefined && input.profile.trim() === '') {
    throw new Error('Browser profile must not be empty');
  }
  return {
    headless: !input.headed,
    channel,
    profile: input.profile?.trim() || undefined
  };
}

export async function launchBrowser(opts: LaunchOptions = {}): Promise<BrowserSession> {
  const headless = opts.headless ?? true;
  const channel = opts.channel ?? 'chromium';

  if (opts.profile) {
    const { userDataDir, profileDirectory } = resolveProfile(opts.profile, channel);
    try {
      const context = await chromium.launchPersistentContext(userDataDir, {
        headless,
        channel: channel === 'chrome' ? 'chrome' : undefined,
        args: profileDirectory ? [`--profile-directory=${profileDirectory}`] : []
      });
      const browser = context.browser();
      if (!browser) throw new Error('Persistent browser context has no browser');
      return { browser, persistentContext: context, close: () => context.close() };
    } catch (err) {
      const detail = (err as Error).message;
      const hint = /not found|not installed/i.test(detail)
        ? 'Chrome is not installed or Playwright cannot find it.'
        : 'Close the browser using this profile first, or use a dedicated profile directory.';
      throw new Error(`Could not open ${channel} profile "${opts.profile}": ${hint} ${detail}`);
    }
  }

  const browser = await chromium.launch({
    headless,
    channel: channel === 'chrome' ? 'chrome' : undefined
  });
  return { browser, close: () => browser.close() };
}

function toSession(input: BrowserInput): BrowserSession {
  if ('browser' in input) return input;
  return { browser: input, close: () => input.close() };
}

/**
 * tsx/esbuild with keepNames wraps functions passed to page.evaluate with a
 * module-local `__name` helper that does not exist in the browser, so every
 * serialized function would throw ReferenceError under `npm run dev`.
 * Defining a no-op helper in the page makes the transformed functions work.
 */
async function installTransformShim(page: Page): Promise<void> {
  await page
    .addInitScript({ content: 'globalThis.__name = globalThis.__name || function (fn) { return fn; };' })
    .catch(() => undefined);
}

export async function newPage(input: BrowserInput, viewport: Viewport): Promise<PageHandle> {
  const session = toSession(input);

  // A persistent context carries the chosen Chrome profile (cookies, logins).
  // Reuse it and close only the page, never the shared context.
  if (session.persistentContext) {
    const page = await session.persistentContext.newPage();
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installTransformShim(page);
    return {
      context: session.persistentContext,
      page,
      close: async () => {
        await page.close();
      }
    };
  }

  const context = await session.browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.dpr ?? 1
  });
  const page = await context.newPage();
  await installTransformShim(page);
  return { context, page, close: () => context.close() };
}

/** Stabilize rendering for deterministic measurement/screenshots. */
export async function stabilizePage(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
  });
  await page.evaluate(() => (document as any).fonts?.ready);
}

/** True when the page is a Shopify storefront password gate served on any path. */
export async function pageHasPasswordGate(page: Page): Promise<boolean> {
  const input = page.locator('input[type="password"]').first();
  if ((await input.count()) === 0) return false;
  if (isStorefrontPasswordUrl(page.url())) return true;
  const text = await page
    .locator('body')
    .innerText()
    .catch(() => '');
  return /password|opening soon|enter store|log in here/i.test(text);
}

/** Fill and submit the Shopify storefront password form, if present. */
export async function passStorefrontPassword(page: Page, password: string): Promise<boolean> {
  const input = page.locator('input[type="password"]').first();
  if ((await input.count()) === 0) return false;

  await input.fill(password);
  const submit = page.locator('form button[type="submit"], form input[type="submit"]').first();
  let passwordResponse: any = null;
  const onResponse = (response: any): void => {
    if (
      response.request().method() === 'POST' &&
      /password|gate/i.test(response.url())
    ) {
      passwordResponse = response;
    }
  };
  page.on('response', onResponse);
  try {
    if ((await submit.count()) > 0) {
      await submit.click().catch(() => undefined);
    } else {
      await input.press('Enter').catch(() => undefined);
    }
    await page.waitForTimeout(1500);
    await page.waitForLoadState('load').catch(() => undefined);
  } finally {
    page.off('response', onResponse);
  }
  if (passwordResponse && passwordResponse.status() === 401) {
    throw new Error(
      'Storefront password rejected (401). The `password` in shopify.theme.toml is often the ' +
        'Shopify CLI Theme Access token, not the storefront password. Add `storefront_password` ' +
        'for the environment, set SHOPIFY_STOREFRONT_PASSWORD, or use --browser chrome --profile ' +
        'with a profile already signed into the store.'
    );
  }
  return true;
}

export async function gotoPage(
  page: Page,
  url: string,
  timeoutMs = 60000,
  storePassword?: string
): Promise<void> {
  const response = await page.goto(url, { waitUntil: 'load', timeout: timeoutMs });
  if (response && response.status() >= 400) {
    throw new Error(`HTTP ${response.status()} for ${url}`);
  }
  if (isStorefrontPasswordUrl(page.url()) || (await pageHasPasswordGate(page))) {
    if (storePassword) {
      await passStorefrontPassword(page, storePassword);
    }
    if (isStorefrontPasswordUrl(page.url()) || (await pageHasPasswordGate(page))) {
      throw new Error(
        'Preview is behind the storefront password gate. Add `storefront_password` to the ' +
          'shopify.theme.toml environment, set SHOPIFY_STOREFRONT_PASSWORD, use ' +
          '--browser chrome --profile "<profile>" with a Chrome profile already signed into the ' +
          'store, or use a password-free preview URL.'
      );
    }
  }
  await stabilizePage(page);
}