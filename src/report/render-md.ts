import type { SessionState } from '../types/domain.js';
import { t } from './i18n.js';

export function renderMarkdown(state: SessionState): string {
  const l = t(state.report.language);
  const counts: Record<string, number> = { blocker: 0, major: 0, minor: 0 };
  for (const f of state.findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;
  const pagesPassed = state.session.pages.filter((p) => p.status === 'completed').length;
  const pagesFailed = state.session.pages.filter((p) => p.status === 'failed').length;

  const lines: string[] = [];
  lines.push(`# ${l.title} — ${state.session.id}`);
  lines.push('');
  lines.push(`> ${l.generated}: ${state.report.generatedAt} · ${l.language}: ${state.report.language}`);
  lines.push('');
  lines.push('## Table of contents');
  lines.push(`- [${l.summary}](#summary)`);
  lines.push(`- [${l.phaseCoverage}](#phase-coverage)`);
  lines.push(`- [${l.findings}](#findings)`);
  lines.push(`- [${l.pages}](#pages)`);
  lines.push(`- [${l.retest}](#retest)`);
  lines.push('');
  lines.push(`<a id="summary"></a>`);
  lines.push(`## ${l.summary}`);
  lines.push('');
  lines.push(`| ${l.total} | ${l.blocker} | ${l.major} | ${l.minor} | ${l.pagesPassed} | ${l.pagesFailed} |`);
  lines.push('|---|---|---|---|---|---|');
  lines.push(`| ${state.findings.length} | ${counts.blocker} | ${counts.major} | ${counts.minor} | ${pagesPassed} | ${pagesFailed} |`);
  lines.push('');
  if (state.session.designSource.fallbackUsed) {
    lines.push(`> ⚠️ ${l.designFallback} (${state.session.designSource.kind})`);
    lines.push('');
  }
  const hasDesignParity = state.session.pages.some((p) =>
    (p.checkResults ?? []).some((r) => r.checkId.startsWith('perfect-pixel.design.'))
  );
  if (!hasDesignParity) {
    lines.push(
      `> ${state.session.designSource.kind === 'none' ? l.designNotConfigured : l.designNotEvaluated}`
    );
    lines.push('');
  }
  lines.push(`<a id="phase-coverage"></a>`);
  lines.push(`## ${l.phaseCoverage}`);
  lines.push(`- Phase 1: ${state.report.phaseCoverage.phase1.join(', ')}`);
  lines.push(`- ${l.phase2NotRun}`);
  lines.push('');
  lines.push(`<a id="findings"></a>`);
  lines.push(`## ${l.findings}`);
  lines.push('');
  if (state.findings.length === 0) {
    lines.push(l.noFindings);
  } else {
    for (const f of state.findings) {
      lines.push(`### ${f.id} — ${f.title}`);
      lines.push(`- ${l.severity}: **${f.severity}** · ${l.category}: ${f.category} · ${l.status}: ${f.status}`);
      lines.push(`- ${l.expected}: ${String(f.expected)} · ${l.actual}: ${String(f.actual)}`);
      lines.push(`- ${l.standard}: ${f.standardRef}`);
      lines.push(`- ${l.location}: ${f.location.selector ?? ''} · ${f.location.viewport.name} ${f.location.viewport.width}×${f.location.viewport.height}`);
      lines.push(`- ${l.evidence}: ${f.evidence.length} · ${l.history}: ${f.history.length}`);
      lines.push('');
    }
  }
  lines.push(`<a id="pages"></a>`);
  lines.push(`## ${l.pages}`);
  lines.push('');
  lines.push(`| ${l.page} | ${l.status} | ${l.viewport} | ${l.url} | ${l.findingsCount} |`);
  lines.push('|---|---|---|---|---|');
  for (const p of state.session.pages) {
    lines.push(`| ${p.id} | ${p.status} | ${p.viewport.name} ${p.viewport.width}×${p.viewport.height} | ${p.url} | ${state.findings.filter((f) => f.pageId === p.id && f.location.viewport.name === p.viewport.name).length} |`);
  }
  lines.push('');
  lines.push(`<a id="retest"></a>`);
  lines.push(`## ${l.retest}`);
  lines.push('');
  if (!(state.retestRounds ?? []).length) {
    lines.push(l.noRetest);
  } else {
    for (const r of state.retestRounds ?? []) {
      lines.push(`### ${l.round} ${r.id}`);
      lines.push(`${r.startedAt} → ${r.completedAt ?? ''} · ${r.results.length} ${l.verdicts}`);
      for (const x of r.results) {
        lines.push(`- ${x.findingId}: **${x.verdict}**${x.reason ? ` — ${x.reason}` : ''}`);
      }
      lines.push('');
    }
  }
  lines.push('---');
  lines.push(`_${l.footer}_`);
  return lines.join('\n');
}