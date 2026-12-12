import fs from 'node:fs';
import path from 'node:path';
import { parseConfig, resolveViewports } from '../../config/session-config.js';
import { readStorePassword } from '../../config/theme-toml.js';
import { loadCatalogue } from '../../standards/catalogue-loader.js';
import { launchBrowser, newPage, gotoPage, resolveLaunchOptions } from '../../browser/playwright-manager.js';
import { startThemeDev, formatThemeDevLinks } from '../../browser/theme-dev.js';
import { runPageChecks } from '../../checks/index.js';
import { resolveConcurrency, mapWithConcurrency } from '../../orchestrator/concurrency.js';
import {
  createSessionState,
  setSessionStatus,
  addPageResult
} from '../../orchestrator/session.js';
import { saveState, sessionDir } from '../../report/state-store.js';
import { renderHtml } from '../../report/render-html.js';
import { renderMarkdown } from '../../report/render-md.js';
import type { CheckResult, Finding, Page, Viewport } from '../../types/domain.js';
import type { DesignContext } from '../../design/compare.js';
import { loadFigmaDesign } from '../../design/figma-adapter.js';
import { loadActionPlan, assertPlanPages, type ActionPlan } from '../../config/action-plan.js';
import { makeEvidence } from '../../browser/evidence.js';
import { captureFindingEvidence } from '../../browser/evidence-capture.js';

function joinUrl(base: string, pagePath: string): string {
  const b = base.replace(/\/+$/, '');
  const p = pagePath.startsWith('/') ? pagePath : `/${pagePath}`;
  return b + p;
}

export function buildPageTasks(
  pagePaths: string[],
  viewports: Viewport[],
  previewUrl: string
): Array<{ pageId: string; url: string; viewport: Viewport }> {
  const tasks: Array<{ pageId: string; url: string; viewport: Viewport }> = [];
  const seen = new Set<string>();
  for (const pagePath of pagePaths) {
    const url = joinUrl(previewUrl, pagePath);
    const pageId = pagePath.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'home';
    for (const viewport of viewports) {
      const key = `${pageId}|${url}|${viewport.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tasks.push({ pageId, url, viewport });
    }
  }
  return tasks;
}

export async function runCommand(opts: Record<string, any>): Promise<number> {
  const cfg = parseConfig(opts);
  const outputRoot = opts.outputDir ?? process.cwd();

  if (opts.link && !cfg.environment) {
    console.error('--link requires --environment <name>; pass --preview-url to test an explicit URL.');
    return 2;
  }

  // FR-002: missing design source must be clarified before running.
  // The skill asks the user interactively; the CLI requires an explicit choice.
  if (!cfg.figmaRef && !opts.designContext && !cfg.noDesign) {
    console.error(
      'Missing design source. Ask the user whether they have Figma, then provide:\n' +
        '  --figma-ref <url> [--design-context <json>]\n' +
        '  or --design-context <json> (screenshot/manual fallback)\n' +
        '  or --no-design (standards-only + advisory, no design parity)'
    );
    return 2;
  }

  // The action plan is validated before any browser or theme process starts.
  let actionPlan: ActionPlan | undefined;
  if (opts.actions) {
    try {
      actionPlan = loadActionPlan(opts.actions);
      assertPlanPages(actionPlan, cfg.pages);
    } catch (err) {
      console.error((err as Error).message);
      return 2;
    }
    if (!cfg.groups.includes('actions')) cfg.groups.push('actions');
  }

  let previewUrl = cfg.previewUrl ?? '';
  let themeSub: any = null;
  let storePassword: string | undefined;
  let state!: ReturnType<typeof createSessionState>;
  let design: DesignContext | undefined;
  let catalogue!: ReturnType<typeof loadCatalogue>;
  let viewports!: ReturnType<typeof resolveViewports>;
  let session!: Awaited<ReturnType<typeof launchBrowser>>;

  // Anything that starts a child process/browser lives inside this setup try so a
  // later validation or launch error cannot leave `shopify theme dev` running.
  try {
    if (cfg.environment) {
      storePassword = readStorePassword(cfg.environment);
      const started = await startThemeDev(cfg.environment, { link: opts.link });
      previewUrl = started.selected.url;
      themeSub = started.sub;
      console.log('Preview links:');
      console.log(formatThemeDevLinks(started.links));
      console.log(`Using: [${started.selected.kind}] ${started.selected.url}`);
    }

    state = createSessionState(cfg, previewUrl);
    if (actionPlan) {
      state.session.actionPlan = { path: opts.actions, actionCount: actionPlan.actions.length };
      if (!state.report.phaseCoverage.phase1.includes('actions')) {
        state.report.phaseCoverage.phase1.push('actions');
      }
    }

    // Design context: explicit JSON file wins; otherwise try Figma adapter (fallback when no MCP client).
    if (opts.designContext) {
      design = JSON.parse(fs.readFileSync(opts.designContext, 'utf8')) as DesignContext;
    } else if (cfg.figmaRef) {
      design = await loadFigmaDesign(cfg.figmaRef);
    }
    if (design) {
      state.session.designSource = {
        kind: design.source === 'figma' ? 'figma' : design.source === 'screenshot' ? 'screenshot' : design.source === 'manual' ? 'manual' : 'none',
        ref: cfg.figmaRef ?? design.ref,
        fallbackUsed: design.fallbackUsed
      };
    }

    setSessionStatus(state, 'running');
    catalogue = loadCatalogue();
    viewports = resolveViewports(cfg.viewports);
    session = await launchBrowser(resolveLaunchOptions(opts));
  } catch (err) {
    if (themeSub) {
      themeSub.kill();
      await themeSub.catch(() => undefined);
    }
    throw err;
  }
  let failed = false;

  try {
    // One task per page × viewport. Concurrency is bounded by both maxPages and
    // maxContexts so a large --max-pages value cannot exceed the browser budget.
    const tasks = buildPageTasks(cfg.pages, viewports, previewUrl);
    const caps = resolveConcurrency({ maxPages: cfg.maxPages, maxContexts: cfg.maxContexts });
    const limit = Math.max(1, Math.min(caps.maxPages, caps.maxContexts));

    const pageResults = await mapWithConcurrency(tasks, limit, async (task) => {
      const startedAt = new Date().toISOString();
      const pageMeta: Page = {
        id: task.pageId,
        url: task.url,
        viewport: task.viewport,
        status: 'running',
        startedAt
      };
      let closePage: (() => Promise<void>) | undefined;
      try {
        const handle = await newPage(session, task.viewport);
        closePage = handle.close;
        const page = handle.page;
        await gotoPage(page, task.url, cfg.timeoutMs, storePassword);
        const evidenceDir = path.join(sessionDir(state.session.id, outputRoot), 'evidence');
        fs.mkdirSync(evidenceDir, { recursive: true });
        const { results, findings } = await runPageChecks(page, task.pageId, catalogue, {
          groups: cfg.groups,
          viewport: task.viewport,
          sessionId: state.session.id,
          design,
          evidenceDir,
          actions: actionPlan,
          pagePath: new URL(task.url).pathname
        });

        // Capture focused evidence first (element crop + annotated context), then the
        // page-level live/design shots that every finding references.
        for (const f of findings) {
          await captureFindingEvidence(page, f, { evidenceDir, viewport: task.viewport });
        }
        const livePath = path.join(evidenceDir, `live-${task.pageId}-${task.viewport.name}.png`);
        await page.screenshot({ path: livePath, fullPage: true });
        let designPath: string | undefined;
        if (design?.screenshotPath && fs.existsSync(design.screenshotPath)) {
          designPath = path.join(evidenceDir, `design-${task.pageId}-${task.viewport.name}.png`);
          fs.copyFileSync(design.screenshotPath, designPath);
        }
        for (const f of findings) {
          f.evidence.push(
            makeEvidence(
              'screenshot',
              { kind: 'live', page: task.pageId, viewport: task.viewport.name },
              { viewport: task.viewport, path: livePath }
            )
          );
          if (designPath) {
            f.evidence.push(
              makeEvidence('screenshot', { kind: 'design', page: task.pageId }, { viewport: task.viewport, path: designPath })
            );
          }
        }

        pageMeta.status = 'completed';
        pageMeta.completedAt = new Date().toISOString();
        return { pageMeta, results, findings } as {
          pageMeta: Page;
          results: CheckResult[];
          findings: Finding[];
        };
      } catch (err) {
        pageMeta.status = 'failed';
        pageMeta.completedAt = new Date().toISOString();
        console.error(`Page failed: ${task.url} (${task.viewport.name}):`, (err as Error).message);
        return { pageMeta, results: [] as CheckResult[], findings: [] as Finding[] };
      } finally {
        await closePage?.().catch(() => undefined);
      }
    });

    for (const result of pageResults) {
      if (result.pageMeta.status === 'failed') failed = true;
      addPageResult(state, result.pageMeta, result.results, result.findings);
    }

    setSessionStatus(state, failed ? 'failed' : 'completed');
    const dir = sessionDir(state.session.id, outputRoot);
    fs.mkdirSync(dir, { recursive: true });
    const htmlPath = path.join(dir, 'report.html');
    const mdPath = path.join(dir, 'report.md');
    fs.writeFileSync(htmlPath, renderHtml(state), 'utf8');
    fs.writeFileSync(mdPath, renderMarkdown(state), 'utf8');
    state.report.formats = { json: 'state.json', html: 'report.html', markdown: 'report.md' };
    state.report.generatedAt = new Date().toISOString();
    saveState(state, outputRoot);

    console.log(`Session ${state.session.id}: ${state.findings.length} findings`);
    console.log(`Report: ${htmlPath}`);
    return failed ? 3 : 0;
  } finally {
    try {
      await session.close();
    } finally {
      if (themeSub) {
        themeSub.kill();
        await themeSub.catch(() => undefined);
      }
    }
  }
}