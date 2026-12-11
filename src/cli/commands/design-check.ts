import fs from 'node:fs';
import path from 'node:path';
import { loadState, saveState, sessionDir } from '../../report/state-store.js';
import { launchBrowser, newPage, gotoPage, resolveLaunchOptions } from '../../browser/playwright-manager.js';
import { checkDesignParity } from '../../design/parity.js';
import { makeFinding } from '../../report/findings.js';
import { captureFindingEvidence } from '../../browser/evidence-capture.js';
import { renderHtml } from '../../report/render-html.js';
import { renderMarkdown } from '../../report/render-md.js';
import { readStorePassword } from '../../config/theme-toml.js';
import type { DesignContext } from '../../design/compare.js';

export async function designCheckCommand(opts: Record<string, any>): Promise<number> {
  const outputRoot = opts.outputDir ?? process.cwd();
  const state = loadState(opts.session, outputRoot);
  if (!opts.designContext) {
    console.error('Missing --design-context <path>');
    return 2;
  }

  let design: DesignContext;
  try {
    design = JSON.parse(fs.readFileSync(path.resolve(opts.designContext), 'utf8')) as DesignContext;
  } catch (err) {
    console.error(`Cannot read design context: ${(err as Error).message}`);
    return 2;
  }
  if (!design.sections || Object.keys(design.sections).length === 0) {
    console.error('Design context has no "sections". Use uiux-test design:import or --write-design-template.');
    return 2;
  }

  const storePassword = readStorePassword(
    opts.environment ?? state.session.previewSource.environment
  );
  state.session.designSource = {
    kind:
      design.source === 'figma'
        ? 'figma'
        : design.source === 'screenshot'
          ? 'screenshot'
          : design.source === 'manual'
            ? 'manual'
            : 'none',
    ref: design.ref,
    fallbackUsed: design.fallbackUsed
  };
  const session = await launchBrowser(resolveLaunchOptions(opts));
  let completedPages = 0;
  let failedPages = 0;
  try {
    for (const page of state.session.pages) {
      let closePage: (() => Promise<void>) | undefined;
      try {
        const handle = await newPage(session, page.viewport);
        closePage = handle.close;
        await gotoPage(handle.page, page.url, 60000, storePassword);
        const evidenceDir = path.join(sessionDir(state.session.id, outputRoot), 'evidence');
        fs.mkdirSync(evidenceDir, { recursive: true });
        const { results, sections } = await checkDesignParity(
          handle.page,
          page.id,
          page.viewport,
          design,
          { evidenceDir }
        );

        // Replace previous design results for this page + viewport, keep standards results.
        page.checkResults = (page.checkResults ?? []).filter(
          (result) => !result.checkId.startsWith('perfect-pixel.design.')
        );
        page.checkResults.push(...results);
        state.findings = state.findings.filter(
          (finding) =>
            !(
              finding.checkId.startsWith('perfect-pixel.design.') &&
              finding.pageId === page.id &&
              finding.location.viewport.name === page.viewport.name
            )
        );
        for (const result of results) {
          if (result.status !== 'fail' || !result.evidence?.length) continue;
          const finding = makeFinding(result, undefined, {
            sessionId: state.session.id,
            pageId: page.id,
            viewport: page.viewport,
            url: page.url
          });
          result.findingId = finding.id;
          state.findings.push(finding);
          await captureFindingEvidence(handle.page, finding, {
            evidenceDir,
            viewport: page.viewport
          });
        }
        for (const section of sections) {
          const score = section.score === undefined ? 'unknown' : `${section.score}%`;
          console.log(`${page.id}/${page.viewport.name} · ${section.name}: ${score} (${section.matched}/${section.total})`);
        }
        completedPages += 1;
      } catch (err) {
        failedPages += 1;
        console.error(`Design check failed for ${page.id}/${page.viewport.name}:`, (err as Error).message);
      } finally {
        await closePage?.().catch(() => undefined);
      }
    }

    state.report.generatedAt = new Date().toISOString();
    state.session.updatedAt = state.report.generatedAt;
    if (completedPages === 0) {
      console.error('Design parity was not updated: all pages failed. Fix the preview/password and retry.');
      return 1;
    }
    saveState(state, outputRoot);
    const dir = sessionDir(state.session.id, outputRoot);
    fs.writeFileSync(path.join(dir, 'report.html'), renderHtml(state), 'utf8');
    fs.writeFileSync(path.join(dir, 'report.md'), renderMarkdown(state), 'utf8');
    console.log(
      `Design parity updated in session ${state.session.id}${failedPages ? ` (${failedPages} page/viewport failed)` : ''}`
    );
    console.log(`Report: ${path.join(dir, 'report.html')}`);
    return failedPages ? 3 : 0;
  } finally {
    await session.close();
  }
}