import fs from 'node:fs';
import path from 'node:path';
import { loadState, saveState, sessionDir } from '../../report/state-store.js';
import { loadCatalogue } from '../../standards/catalogue-loader.js';
import { launchBrowser, newPage, gotoPage, resolveLaunchOptions } from '../../browser/playwright-manager.js';
import { runPageChecks } from '../../checks/index.js';
import { mergeFindings } from '../../orchestrator/merge.js';
import { resolveViewports } from '../../config/session-config.js';
import { readStorePassword } from '../../config/theme-toml.js';
import { loadActionPlan, assertPlanPages, type ActionPlan } from '../../config/action-plan.js';
import { captureFindingEvidence } from '../../browser/evidence-capture.js';
import type { CheckGroup } from '../../types/domain.js';

export async function checkCommand(opts: Record<string, any>): Promise<number> {
  const outputRoot = opts.outputDir ?? process.cwd();
  const state = loadState(opts.session, outputRoot);
  const catalogue = loadCatalogue();
  const pageMeta = state.session.pages.find((p) => p.id === opts.page);
  const url = pageMeta?.url ?? state.session.previewSource.url ?? state.session.previewSource.localUrl;
  if (!url) throw new Error('No URL for page; provide session with preview source');
  const viewport = pageMeta?.viewport ?? resolveViewports([opts.viewport ?? 'desktop'])[0];
  const groups = (opts.group ? [opts.group] : ['typography', 'spacing', 'dom-w3c', 'a11y']) as CheckGroup[];
  const storePassword = readStorePassword(
    opts.environment ?? state.session.previewSource.environment
  );

  let actionPlan: ActionPlan | undefined;
  if (opts.actions) {
    try {
      actionPlan = loadActionPlan(opts.actions);
      assertPlanPages(
        actionPlan,
        state.session.pages.length
          ? state.session.pages.map((p) => new URL(p.url).pathname)
          : [new URL(url).pathname]
      );
    } catch (err) {
      console.error((err as Error).message);
      return 2;
    }
    if (!groups.includes('actions')) groups.push('actions');
  }
  const evidenceDir = path.join(sessionDir(state.session.id, outputRoot), 'evidence');
  fs.mkdirSync(evidenceDir, { recursive: true });

  const session = await launchBrowser(resolveLaunchOptions(opts));
  try {
    const { page, close } = await newPage(session, viewport);
    await gotoPage(page, url, undefined, storePassword);
    const { findings } = await runPageChecks(page, opts.page, catalogue, {
      groups,
      viewport,
      sessionId: state.session.id,
      actions: actionPlan,
      pagePath: new URL(url).pathname,
      evidenceDir
    });
    for (const finding of findings) {
      await captureFindingEvidence(page, finding, { evidenceDir, viewport });
    }
    mergeFindings(state, findings);
    saveState(state, outputRoot);
    await close();
    console.log(`Checked ${opts.page}: ${findings.length} findings merged`);
    return 0;
  } finally {
    await session.close();
  }
}