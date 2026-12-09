import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import type { Viewport } from '../types/domain.js';

export interface LaunchOptions {
  headless?: boolean;
  channel?: 'chrome' | 'chromium';
}

export async function launchBrowser(opts: LaunchOptions = {}): Promise<Browser> {
  return chromium.launch({
    headless: opts.headless ?? true,
    channel: opts.channel === 'chrome' ? 'chrome' : undefined
  });
}

export async function newPage(
  browser: Browser,
  viewport: Viewport
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.dpr ?? 1
  });
  const page = await context.newPage();
  return { context, page };
}

/** Stabilize rendering for deterministic measurement/screenshots. */
export async function stabilizePage(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
  });
  await page.evaluate(() => (document as any).fonts?.ready);
}

export async function gotoPage(page: Page, url: string, timeoutMs = 60000): Promise<void> {
  const response = await page.goto(url, { waitUntil: 'load', timeout: timeoutMs });
  if (response && response.status() >= 400) {
    throw new Error(`HTTP ${response.status()} for ${url}`);
  }
  await stabilizePage(page);
}