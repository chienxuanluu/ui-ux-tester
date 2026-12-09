import fs from 'node:fs';
import path from 'node:path';
import { execa } from 'execa';
import { parseConfig, resolveViewports } from '../../config/session-config.js';
import { loadCatalogue } from '../../standards/catalogue-loader.js';
import { launchBrowser, newPage, gotoPage } from '../../browser/playwright-manager.js';
import { runPageChecks } from '../../checks/index.js';
import {
  createSessionState,
  setSessionStatus,
  addPageResult
} from '../../orchestrator/session.js';
import { saveState, sessionDir } from '../../report/state-store.js';
import { renderHtml } from '../../report/render-html.js';
import { renderMarkdown } from '../../report/render-md.js';
import type { Page } from '../../types/domain.js';
import type { DesignContext } from '../../design/compare.js';
import { loadFigmaDesign } from '../../design/figma-adapter.js';
import { makeEvidence } from '../../browser/evidence.js';

function joinUrl(base: string, pagePath: string): string {
  const b = base.replace(/\/+$/, '');
  const p = pagePath.startsWith('/') ? pagePath : `/${pagePath}`;
  return b + p;
}

async function startThemeDev(environment: string): Promise<{ url: string; sub: any }> {
  const sub = execa('shopify', ['theme', 'dev', '--environment', environment], {
    all: true,
    buffer: false,
    reject: false
  });
  const url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('shopify theme dev timeout')), 90000);
    sub.all?.on('data', (chunk: Buffer) => {
      const m = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
      if (m) {
        clearTimeout(timer);
        resolve(m[0]);
      }
    });
    sub.catch((err: Error) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  return { url, sub };
}

export async function runCommand(opts: Record<string, any>): Promise<number> {
  const cfg = parseConfig(opts);
  const outputRoot = opts.outputDir ?? process.cwd();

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

  let previewUrl = cfg.previewUrl ?? '';
  let themeSub: any = null;
  if (cfg.environment) {
    const started = await startThemeDev(cfg.environment);
    previewUrl = started.url;
    themeSub = started.sub;
  }

  const state = createSessionState(cfg, previewUrl);

  // Design context: explicit JSON file wins; otherwise try Figma adapter (fallback when no MCP client).
  let design: DesignContext | undefined;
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
  const catalogue = loadCatalogue();
  const viewports = resolveViewports(cfg.viewports);
  const browser = await launchBrowser();
  let failed = false;

  try {
    for (const pagePath of cfg.pages) {
      const url = joinUrl(previewUrl, pagePath);
      const pageId = pagePath.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'home';
      for (const viewport of viewports) {
        const startedAt = new Date().toISOString();
        const pageMeta: Page = { id: pageId, url, viewport, status: 'running', startedAt };
        try {
          const { context, page } = await newPage(browser, viewport);
          await gotoPage(page, url, cfg.timeoutMs);
          const { results, findings } = await runPageChecks(page, pageId, catalogue, {
            groups: cfg.groups,
            viewport,
            sessionId: state.session.id,
            design
          });

          // Capture screenshots: live page, design comparison (if provided), and per-finding crops.
          const evidenceDir = path.join(sessionDir(state.session.id, outputRoot), 'evidence');
          fs.mkdirSync(evidenceDir, { recursive: true });
          const livePath = path.join(evidenceDir, `live-${pageId}-${viewport.name}.png`);
          await page.screenshot({ path: livePath, fullPage: true });
          let designPath: string | undefined;
          if (design?.screenshotPath && fs.existsSync(design.screenshotPath)) {
            designPath = path.join(evidenceDir, `design-${pageId}-${viewport.name}.png`);
            fs.copyFileSync(design.screenshotPath, designPath);
          }
          for (const f of findings) {
            f.evidence.push(makeEvidence('screenshot', { kind: 'live', page: pageId, viewport: viewport.name }, { viewport, path: livePath }));
            if (designPath) {
              f.evidence.push(makeEvidence('screenshot', { kind: 'design', page: pageId }, { viewport, path: designPath }));
            }
            if (f.location.selector) {
              try {
                const elPath = path.join(evidenceDir, `finding-${f.id}.png`);
                await page.locator(f.location.selector).first().screenshot({ path: elPath, timeout: 5000 });
                f.evidence.push(makeEvidence('screenshot', { kind: 'element', selector: f.location.selector }, { viewport, path: elPath }));
              } catch {
                // selector not capturable; keep other evidence
              }
            }
          }

          pageMeta.status = 'completed';
          pageMeta.completedAt = new Date().toISOString();
          addPageResult(state, pageMeta, results, findings);
          await context.close();
        } catch (err) {
          failed = true;
          pageMeta.status = 'failed';
          pageMeta.completedAt = new Date().toISOString();
          addPageResult(state, pageMeta, [], []);
          console.error(`Page failed: ${url} (${viewport.name}):`, (err as Error).message);
        }
      }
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
    await browser.close();
    if (themeSub) themeSub.kill();
  }
}