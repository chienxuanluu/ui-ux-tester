import type { SessionState } from '../types/domain.js';
import { t } from './i18n.js';

export function renderMarkdown(state: SessionState): string {
  const l = t(state.report.language);
  const lines: string[] = [];
  lines.push(`# ${l.title} — ${state.session.id}`);
  lines.push('');
  lines.push(`Generated: ${state.report.generatedAt} · Language: ${state.report.language}`);
  lines.push('');
  lines.push(`## ${l.summary}`);
  const counts: Record<string, number> = {};
  for (const f of state.findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;
  lines.push(`Blocker: ${counts.blocker ?? 0} · Major: ${counts.major ?? 0} · Minor: ${counts.minor ?? 0} · Total: ${state.findings.length}`);
  lines.push('');
  lines.push(`## ${l.phaseCoverage}`);
  lines.push(`Phase 1: ${state.report.phaseCoverage.phase1.join(', ')}`);
  lines.push(l.phase2NotRun);
  lines.push('');
  lines.push(`## ${l.findings}`);
  if (state.findings.length === 0) {
    lines.push(l.noFindings);
  } else {
    lines.push(`| ID | ${l.severity} | ${l.category} | Title | ${l.expected} | ${l.actual} | ${l.status} |`);
    lines.push('|---|---|---|---|---|---|---|');
    for (const f of state.findings) {
      lines.push(`| ${f.id} | ${f.severity} | ${f.category} | ${f.title} | ${String(f.expected)} | ${String(f.actual)} | ${f.status} |`);
    }
  }
  return lines.join('\n');
}