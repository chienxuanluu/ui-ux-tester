import { loadState, saveState } from '../../report/state-store.js';
import { loadCatalogue } from '../../standards/catalogue-loader.js';
import { launchBrowser, newPage, gotoPage, resolveLaunchOptions } from '../../browser/playwright-manager.js';
import { runPageChecks } from '../../checks/index.js';
import { matchFinding } from '../../report/retest-matching.js';
import { transition } from '../../report/state-machine.js';
import { makeEvidence } from '../../browser/evidence.js';
import { readStorePassword } from '../../config/theme-toml.js';
import { renderHtml } from '../../report/render-html.js';
import { sessionDir } from '../../report/state-store.js';
import fs from 'node:fs';
import path from 'node:path';
import { loadActionPlan, assertPlanPages, type ActionPlan } from '../../config/action-plan.js';
export async function retestCommand(opts: Record<string, any>): Promise<number> {
  const outputRoot = opts.outputDir ?? process.cwd();
  const state = loadState(opts.session, outputRoot);
  const catalogue = loadCatalogue();
  const ids: string[] | undefined = opts.findings?.split(',').map((s: string) => s.trim());
  const targets = state.findings.filter(
    (f) => (ids ? ids.includes(f.id) : f.status === 'fixed' || f.status === 'open')
  );
  if (targets.length === 0) {
    console.log('No findings to retest.');
    return 0;
  }

  // Action findings can only be retested with the plan that declares them;
  // silently re-running without it would turn a broken action into a false pass.
  let actionPlan: ActionPlan | undefined;
  if (targets.some((f) => f.checkId.startsWith('actions.'))) {
    const planPath = opts.actions ?? state.session.actionPlan?.path;
    if (!planPath) {
      console.error(
        'Action finding retest requires the action plan: pass --actions <path> or rerun ' +
          'the original run with --actions so the session records it.'
      );
      return 2;
    }
    try {
      actionPlan = loadActionPlan(planPath);
      assertPlanPages(
        actionPlan,
        state.session.pages.map((p) => new URL(p.url).pathname)
      );
    } catch (err) {
      console.error((err as Error).message);
      return 2;
    }
  }

  const session = await launchBrowser(resolveLaunchOptions(opts));
  const storePassword = readStorePassword(
    opts.environment ?? state.session.previewSource.environment
  );
  const evidenceDir = path.join(sessionDir(state.session.id, outputRoot), 'evidence');
  fs.mkdirSync(evidenceDir, { recursive: true });
  const roundId = `retest-${Date.now()}`;
  const results: any[] = [];
  let needsConfirm = false;

  try {
    for (const finding of targets) {
      const pageMeta = state.session.pages.find((p) => p.id === finding.pageId);
      const url = finding.location.url ?? pageMeta?.url;
      if (!url) continue;
      const viewport = finding.location.viewport;
      const { page, close } = await newPage(session, viewport);
      await gotoPage(page, url, undefined, storePassword);
      const { results: newResults, findings: newFindings } = await runPageChecks(
        page,
        finding.pageId,
        catalogue,
        {
          groups: [finding.checkId.split('.')[0] as any],
          viewport,
          sessionId: state.session.id,
          actions: actionPlan,
          pagePath: new URL(url).pathname,
          evidenceDir
        }
      );
      await close();

      // Move to in_retest (dev reported fixed externally).
      if (finding.status === 'open' || finding.status === 'qa_rejected') {
        transition(finding, 'fixed', 'tester', { reason: 'Dev reported fix' });
      }
      if (finding.status === 'fixed') {
        transition(finding, 'in_retest', 'runner', { retestRoundId: roundId });
      }

      const stillFailing = newFindings.find((nf) => nf.checkId === finding.checkId);
      const match = stillFailing ? matchFinding([finding], stillFailing) : { matched: finding, locationChanged: false };

      if (match.locationChanged && !opts.confirm) {
        needsConfirm = true;
        finding.history.push({
          at: new Date().toISOString(),
          actor: 'runner',
          from: finding.status,
          to: finding.status,
          reason: 'location_changed: selector changed; awaiting tester confirm before QA verdict',
          retestRoundId: roundId
        });
        console.log(`location_changed for ${finding.id}; rerun with --confirm after tester review.`);
        continue;
      }

      if (stillFailing) {
        transition(finding, 'qa_rejected', 'runner', {
          reason: 'Issue still present after fix',
          evidence: stillFailing.evidence,
          retestRoundId: roundId
        });
        results.push({ findingId: finding.id, verdict: 'qa_rejected', evidence: stillFailing.evidence, reason: 'Issue still present after fix' });
      } else {
        const passResult = newResults.find((r) => r.checkId === finding.checkId && r.status === 'pass');
        const evidence = passResult?.evidence?.length
          ? passResult.evidence
          : [makeEvidence('manual', { note: 'Retest passed; issue no longer detected', selector: finding.location.selector }, { viewport })];
        transition(finding, 'qa_done', 'runner', { evidence, retestRoundId: roundId });
        results.push({ findingId: finding.id, verdict: 'qa_done', evidence });
      }
    }

    state.retestRounds = state.retestRounds ?? [];
    state.retestRounds.push({
      id: roundId,
      sessionId: state.session.id,
      findingIds: targets.map((f) => f.id),
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      results
    });
    state.report.generatedAt = new Date().toISOString();
    saveState(state, outputRoot);
    const dir = sessionDir(state.session.id, outputRoot);
    fs.writeFileSync(path.join(dir, 'report.html'), renderHtml(state), 'utf8');
    console.log(`Retest round ${roundId}: ${results.length} verdicts${needsConfirm ? ' (some awaiting confirm)' : ''}`);
    return 0;
  } finally {
    await session.close();
  }
}