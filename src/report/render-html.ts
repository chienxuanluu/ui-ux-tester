import type { SessionState } from '../types/domain.js';
import { t } from './i18n.js';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderHtml(state: SessionState): string {
  const l = t(state.report.language);
  const counts: Record<string, number> = {};
  for (const f of state.findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;

  const rows = state.findings
    .map(
      (f) => `<tr>
        <td><code>${esc(f.id)}</code></td>
        <td>${esc(f.severity)}</td>
        <td>${esc(f.category)}</td>
        <td>${esc(f.title)}</td>
        <td>${esc(f.expected)}</td>
        <td>${esc(f.actual)}</td>
        <td><a href="${esc(f.standardRef)}">${esc(f.standardRef)}</a></td>
        <td>${esc(f.status)}</td>
        <td>${f.evidence.length}</td>
        <td>${f.history.length}</td>
      </tr>`
    )
    .join('\n');

  const designBanner = state.session.designSource.fallbackUsed
    ? `<p><strong>NEEDS_REVIEW:</strong> design fallback used (${esc(state.session.designSource.kind)}); values are not from Figma MCP.</p>`
    : '';

  const retestSection = (state.retestRounds ?? [])
    .map(
      (r) => `<li>${esc(r.id)} — ${r.results.length} verdicts: ${r.results
        .map((x) => `${esc(x.findingId)} → ${esc(x.verdict)}`)
        .join(', ')}</li>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="${state.report.language}">
<head>
<meta charset="utf-8" />
<title>${esc(l.title)} — ${esc(state.session.id)}</title>
<style>
  body{font-family:system-ui,Arial,sans-serif;margin:24px;color:#111}
  table{border-collapse:collapse;width:100%;margin-top:12px}
  th,td{border:1px solid #ddd;padding:6px 8px;text-align:left;font-size:14px}
  th{background:#f5f5f5}
  code{font-size:12px}
  .meta{color:#555;font-size:13px}
</style>
</head>
<body>
<h1>${esc(l.title)}</h1>
<p class="meta">Session: ${esc(state.session.id)} · Generated: ${esc(state.report.generatedAt)} · Language: ${esc(state.report.language)}</p>
${designBanner}
<h2>${esc(l.summary)}</h2>
<p>Blocker: ${counts.blocker ?? 0} · Major: ${counts.major ?? 0} · Minor: ${counts.minor ?? 0} · Total: ${state.findings.length}</p>
<h2>${esc(l.phaseCoverage)}</h2>
<p>Phase 1: ${esc(state.report.phaseCoverage.phase1.join(', '))}</p>
<p>${esc(l.phase2NotRun)}</p>
<h2>${esc(l.findings)}</h2>
${
  state.findings.length === 0
    ? `<p>${esc(l.noFindings)}</p>`
    : `<table>
<thead><tr><th>ID</th><th>${esc(l.severity)}</th><th>${esc(l.category)}</th><th>Title</th><th>${esc(l.expected)}</th><th>${esc(l.actual)}</th><th>${esc(l.standard)}</th><th>${esc(l.status)}</th><th>${esc(l.evidence)}</th><th>History</th></tr></thead>
<tbody>${rows}</tbody>
</table>`
}
${retestSection ? `<h2>Retest rounds</h2><ul>${retestSection}</ul>` : ''}
</body>
</html>`;
}