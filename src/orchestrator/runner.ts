import type { Browser } from 'playwright';
import type { Catalogue, CheckGroup, Finding, Viewport } from '../types/domain.js';
import { newPage, gotoPage } from '../browser/playwright-manager.js';
import { runPageChecks } from '../checks/index.js';
import { mapWithConcurrency, resolveConcurrency } from './concurrency.js';
import type { DesignContext } from '../design/compare.js';

export interface PageTask {
  id: string;
  url: string;
  viewport: Viewport;
  groups?: CheckGroup[];
}

export interface PageRunResult {
  pageId: string;
  url: string;
  status: 'completed' | 'failed';
  findings: Finding[];
  error?: string;
  durationMs: number;
}

/** Run pages in parallel with caps; a failed page does not abort others. */
export async function runPagesParallel(
  browser: Browser,
  tasks: PageTask[],
  catalogue: Catalogue,
  opts: { sessionId: string; maxPages?: number; maxContexts?: number; design?: DesignContext; timeoutMs?: number }
): Promise<PageRunResult[]> {
  const caps = resolveConcurrency({ maxPages: opts.maxPages, maxContexts: opts.maxContexts });
  return mapWithConcurrency(tasks, caps.maxPages, async (task) => {
    const start = Date.now();
    try {
      const { context, page } = await newPage(browser, task.viewport);
      await gotoPage(page, task.url, opts.timeoutMs ?? 60000);
      const { findings } = await runPageChecks(page, task.id, catalogue, {
        groups: task.groups,
        viewport: task.viewport,
        sessionId: opts.sessionId,
        design: opts.design
      });
      await context.close();
      return { pageId: task.id, url: task.url, status: 'completed' as const, findings, durationMs: Date.now() - start };
    } catch (err) {
      return { pageId: task.id, url: task.url, status: 'failed' as const, findings: [], error: (err as Error).message, durationMs: Date.now() - start };
    }
  });
}