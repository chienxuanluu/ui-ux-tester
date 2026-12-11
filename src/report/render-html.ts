import path from 'node:path';
import type { CheckResult, Evidence, Finding, SessionState } from '../types/domain.js';
import { t } from './i18n.js';
import { groupFindings, type FindingGroup } from './grouping.js';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function badge(kind: string, value: string): string {
  return `<span class="badge ${esc(kind)}-${esc(value)}">${esc(value)}</span>`;
}

function shotSrc(e: Evidence): string {
  return e.path ? `evidence/${path.basename(e.path)}` : '';
}

function contentOf(e: Evidence): Record<string, any> {
  return (e.content ?? {}) as Record<string, any>;
}

function uniqShots(shots: Evidence[]): Evidence[] {
  const seen = new Set<string>();
  return shots.filter((e) => {
    const key = e.path ?? '';
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function groupEvidence(group: FindingGroup): {
  contexts: Evidence[];
  elements: Evidence[];
  live: Evidence[];
  design: Evidence[];
} {
  const shots = uniqShots(group.findings.flatMap((f) => f.evidence).filter((e) => e.type === 'screenshot'));
  return {
    contexts: shots.filter((e) => contentOf(e).kind === 'context'),
    elements: shots.filter((e) => contentOf(e).kind === 'element'),
    live: shots.filter((e) => contentOf(e).kind === 'live'),
    design: shots.filter((e) => contentOf(e).kind === 'design')
  };
}

function shotFigure(e: Evidence, label: string): string {
  const src = shotSrc(e);
  if (!src) return '';
  const content = contentOf(e);
  const caption = content.detail || content.selector || '';
  const text = caption ? `${label} — ${caption}` : label;
  return `<figure class="shot">
  <button type="button" class="shot-open" data-full="${esc(src)}" data-caption="${esc(text)}">
    <img src="${esc(src)}" alt="${esc(label)}" loading="lazy" />
  </button>
  <figcaption><span class="shot-label">${esc(label)}</span>${caption ? `<code>${esc(caption)}</code>` : ''}</figcaption>
</figure>`;
}

function evidenceBlock(group: FindingGroup, l: ReturnType<typeof t>): string {
  const { contexts, elements, live, design } = groupEvidence(group);
  const primaryContexts = contexts.slice(0, 3);
  const primaryElements = elements.slice(0, 3);
  const moreContexts = contexts.slice(3);
  const moreElements = elements.slice(3);

  let html = '';
  if (primaryContexts.length || primaryElements.length) {
    html += '<div class="evidence-grid">';
    for (const e of primaryContexts) html += shotFigure(e, l.where);
    for (const e of primaryElements) html += shotFigure(e, l.elementShot);
    html += '</div>';
  }
  if (moreContexts.length || moreElements.length) {
    html += `<details class="more-evidence"><summary>${esc(l.showAllEvidence)} (${moreContexts.length + moreElements.length})</summary><div class="evidence-grid">`;
    for (const e of moreContexts) html += shotFigure(e, l.where);
    for (const e of moreElements) html += shotFigure(e, l.elementShot);
    html += '</div></details>';
  }
  if (live.length || design.length) {
    html += `<details class="fullpage"><summary>${esc(l.fullPageShots)}</summary><div class="evidence-grid">`;
    for (const e of live) html += shotFigure(e, l.liveShot);
    for (const e of design) html += shotFigure(e, l.designShot);
    html += '</div></details>';
  }
  return html;
}

function occurrenceList(group: FindingGroup, l: ReturnType<typeof t>): string {
  const visible = group.findings.slice(0, 30);
  const rest = group.findings.slice(30);
  const row = (f: Finding) =>
    `<li class="finding occ">
      <div class="occ-main"><code>${esc(f.location.selector ?? 'document')}</code><span class="chip">${esc(f.location.viewport.name)}</span>${badge('status', f.status)}</div>
      <div class="occ-meta">${esc(f.id)} · ${esc(l.page)}: ${esc(f.pageId)}</div>
    </li>`;
  let html = `<ul class="occurrences">${visible.map(row).join('')}</ul>`;
  if (rest.length) {
    html += `<details class="more-occ"><summary>+ ${rest.length} ${esc(l.moreOccurrences)}</summary><ul class="occurrences">${rest
      .map(row)
      .join('')}</ul></details>`;
  }
  return html;
}

function copyText(group: FindingGroup, l: ReturnType<typeof t>): string {
  const rep = group.findings[0];
  const lines = [
    `[${group.severity}] ${group.title}`,
    `${l.checks}: ${group.checkIds.join(', ')}`,
    `${l.component}: ${group.componentKey}`,
    `${l.expected}: ${String(rep.expected ?? '')}`,
    `${l.actual}: ${String(rep.actual ?? '').slice(0, 600)}`,
    `${l.occurrences} (${group.count}):`,
    ...group.findings.slice(0, 20).map(
      (f) => `- ${f.pageId} / ${f.location.viewport.name} / ${f.location.selector ?? 'document'}`
    ),
    `${l.standard}: ${rep.standardRef}`
  ];
  return lines.join('\n');
}

function groupCard(group: FindingGroup, index: number, l: ReturnType<typeof t>): string {
  const rep = group.findings[0];
  const search = [
    group.title,
    group.key,
    group.componentKey,
    ...group.checkIds,
    ...group.findings.map((f) => `${f.location.selector ?? ''} ${f.id}`)
  ]
    .join(' ')
    .toLowerCase();
  const statuses = Array.from(new Set(group.findings.map((f) => f.status)));
  const checks = group.checkIds.map((id) => `<code>${esc(id)}</code>`).join(' ');
  return `<article class="group" id="group-${index}" data-severity="${esc(group.severity)}" data-category="${esc(
    group.category
  )}" data-pages="${esc(group.pageIds.join(' '))}" data-viewports="${esc(
    group.viewports.join(' ')
  )}" data-statuses="${esc(statuses.join(' '))}" data-search="${esc(search)}">
  <button type="button" class="group-toggle" aria-expanded="false">
    ${badge('severity', group.severity)}
    <span class="group-title">${esc(group.title)}</span>
    <span class="count">${group.count}</span>
    <span class="chips">${group.viewports.map((v) => `<span class="chip">${esc(v)}</span>`).join('')}</span>
    <span class="chevron" aria-hidden="true">▸</span>
  </button>
  <div class="group-body" hidden>
    <div class="summary">
      <div><span class="label">${esc(l.expected)}</span><span>${esc(String(rep.expected ?? '—'))}</span></div>
      <div><span class="label">${esc(l.actual)}</span><span class="actual">${esc(String(rep.actual ?? '—'))}</span></div>
    </div>
    <div class="meta">
      <span>${esc(l.component)} <code>${esc(group.componentKey)}</code></span>
      <span>${esc(l.checks)} ${checks}</span>
      <span>${esc(l.viewports)} ${group.viewports.map((v) => `<span class="chip">${esc(v)}</span>`).join('')}</span>
    </div>
    ${evidenceBlock(group, l)}
    <h4>${esc(l.occurrences)} (${group.count})</h4>
    ${occurrenceList(group, l)}
    <div class="group-actions">
      <button type="button" class="btn copy-btn" data-copy="${esc(copyText(group, l))}">${esc(l.copyForDev)}</button>
      <a class="btn ghost" href="${esc(rep.standardRef)}" target="_blank" rel="noreferrer">${esc(l.standard)} ↗</a>
    </div>
    <details class="history"><summary>${esc(l.history)}</summary>
      <ol class="timeline">${rep.history
        .map(
          (h) =>
            `<li><span class="muted">${esc(h.at)}</span> · <strong>${esc(h.actor)}</strong> ${esc(h.from)} → ${esc(h.to)}${
              h.reason ? `<div class="muted">${esc(h.reason)}</div>` : ''
            }</li>`
        )
        .join('')}</ol>
    </details>
  </div>
</article>`;
}

function pagesRows(state: SessionState): string {
  return state.session.pages
    .map(
      (p) => `<tr>
      <td>${esc(p.id)}</td>
      <td>${badge('status', p.status)}</td>
      <td>${esc(p.viewport.name)} ${esc(p.viewport.width)}×${esc(p.viewport.height)}</td>
      <td><a href="${esc(p.url)}">${esc(p.url)}</a></td>
      <td>${state.findings.filter((f) => f.pageId === p.id && f.location.viewport.name === p.viewport.name).length}</td>
    </tr>`
    )
    .join('');
}

function retestHtml(state: SessionState, l: ReturnType<typeof t>): string {
  if (!(state.retestRounds ?? []).length) return `<p class="empty">${esc(l.noRetest)}</p>`;
  return (state.retestRounds ?? [])
    .map(
      (r) => `<div class="round">
        <h3>${esc(l.round)} ${esc(r.id)}</h3>
        <p class="muted">${esc(r.startedAt)} → ${esc(r.completedAt ?? '')} · ${r.results.length} ${esc(l.verdicts)}</p>
        <ul>${r.results
          .map(
            (x) =>
              `<li><code>${esc(x.findingId)}</code> ${badge('status', x.verdict)}${x.reason ? ` — ${esc(x.reason)}` : ''}</li>`
          )
          .join('')}</ul>
      </div>`
    )
    .join('');
}

function checklistHtml(state: SessionState, l: ReturnType<typeof t>): string {
  return l.checklist
    .map(
      (item, i) =>
        `<label class="check"><input type="checkbox" data-check="${i}" /> <span>${esc(item)}</span></label>`
    )
    .join('');
}

function scopeHtml(l: ReturnType<typeof t>): string {
  return `<p>${esc(l.scopeBody)}</p><ul>${l.scopePoints.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
}

interface DesignSectionReport {
  key: string;
  name: string;
  viewport?: string;
  target?: string;
  sourceFile?: string;
  selector?: string;
  liveShot?: string;
  designShot?: string;
  spacingShot?: string;
  matched: number;
  total: number;
  unknown: number;
  score?: number;
  diffs: CheckResult[];
}

function designParity(state: SessionState): {
  sections: DesignSectionReport[];
  findings: Finding[];
} {
  const buckets = new Map<
    string,
    {
      name: string;
      viewport?: string;
      target?: string;
      sourceFile?: string;
      selector?: string;
      liveShot?: string;
      designShot?: string;
      spacingShot?: string;
      results: CheckResult[];
    }
  >();
  for (const page of state.session.pages) {
    for (const result of page.checkResults ?? []) {
      if (!result.checkId.startsWith('perfect-pixel.design.')) continue;
      const content = (result.evidence?.[0]?.content ?? {}) as Record<string, any>;
      const key = String(content.section ?? result.checkId.slice('perfect-pixel.design.'.length));
      const viewport = typeof content.viewport === 'string' ? content.viewport : undefined;
      const target = typeof content.target === 'string' ? content.target : undefined;
      const bucketKey = `${key}|${viewport ?? 'all'}|${target ?? 'all'}`;
      const bucket = buckets.get(bucketKey) ?? {
        name: String(content.sectionName ?? key),
        viewport,
        target,
        sourceFile: typeof content.sourceFile === 'string' ? content.sourceFile : undefined,
        selector: typeof content.selector === 'string' ? content.selector : undefined,
        results: []
      };
      bucket.results.push(result);
      for (const evidence of result.evidence ?? []) {
        const evidenceContent = (evidence.content ?? {}) as Record<string, any>;
        if (evidenceContent.kind === 'section-live' && evidence.path) bucket.liveShot = evidence.path;
        if (evidenceContent.kind === 'section-design' && evidence.path) bucket.designShot = evidence.path;
        if (evidenceContent.kind === 'section-spacing' && evidence.path) bucket.spacingShot = evidence.path;
      }
      buckets.set(bucketKey, bucket);
    }
  }

  const sections: DesignSectionReport[] = [];
  for (const [bucketKey, bucket] of buckets) {
    const key = bucketKey.split('|')[0];
    const judged = bucket.results.filter((r) => r.status === 'pass' || r.status === 'fail');
    const matched = judged.filter((r) => r.status === 'pass').length;
    const diffs = judged.filter((r) => r.status === 'fail');
    const unknown = bucket.results.filter((result) => {
      if (result.status !== 'unknown') return false;
      const content = (result.evidence?.[0]?.content ?? {}) as Record<string, any>;
      return content.property !== 'section-screenshot';
    }).length;
    sections.push({
      key,
      name: bucket.name,
      viewport: bucket.viewport,
      target: bucket.target,
      sourceFile: bucket.sourceFile,
      selector: bucket.selector,
      liveShot: bucket.liveShot,
      designShot: bucket.designShot,
      spacingShot: bucket.spacingShot,
      matched,
      total: judged.length,
      unknown,
      score: judged.length ? Math.round((matched / judged.length) * 100) : undefined,
      diffs
    });
  }

  return {
    sections: sections.sort((a, b) => (a.score ?? 101) - (b.score ?? 101)),
    findings: state.findings.filter((f) => f.checkId.startsWith('perfect-pixel.design.'))
  };
}

function pathShot(filePath: string | undefined, label: string): string {
  if (!filePath) return '';
  const rel = `evidence/${path.basename(filePath)}`;
  return `<figure class="shot">
    <button type="button" class="shot-open" data-full="${esc(rel)}" data-caption="${esc(label)}">
      <img src="${esc(rel)}" alt="${esc(label)}" loading="lazy" />
    </button>
    <figcaption><span class="shot-label">${esc(label)}</span></figcaption>
  </figure>`;
}

function diffThumb(filePath: string | undefined, label: string): string {
  if (!filePath) return '<span class="muted">—</span>';
  const rel = `evidence/${path.basename(filePath)}`;
  return `<button type="button" class="shot-open diff-thumb-btn" data-full="${esc(rel)}" data-caption="${esc(label)}">
    <img class="diff-thumb" src="${esc(rel)}" alt="${esc(label)}" loading="lazy" />
  </button>`;
}

function designParityHtml(state: SessionState, l: ReturnType<typeof t>): string {
  const parity = designParity(state);
  if (parity.sections.length === 0) {
    return `<div class="panel design-empty">
      <h3>${esc(l.designParity)}</h3>
      <p>${esc(l.designNotConfigured)}</p>
      <p class="muted">${esc(l.designHowTo)}</p>
    </div>`;
  }
  const findingById = new Map(state.findings.map((finding) => [finding.id, finding]));

  const targets = Array.from(new Set(parity.sections.map((section) => section.target ?? 'All')));
  const targetBar =
    targets.length > 1
      ? `<div class="design-targets">
        <button type="button" class="active" data-design-target="">${esc(l.all)}</button>
        ${targets
          .map(
            (target) =>
              `<button type="button" data-design-target="${esc(target)}">${esc(target)}</button>`
          )
          .join('')}
      </div>`
      : '';

  const cards = parity.sections
    .map((section) => {
      const score = section.score === undefined ? '—' : `${section.score}%`;
      const diffs = section.diffs.length
        ? `<table class="table diff-table">
          <thead><tr><th>${esc(l.component)}</th><th>${esc(l.expected)}</th><th>${esc(l.actual)}</th><th>Δ</th><th>${esc(l.evidence)}</th></tr></thead>
          <tbody>${section.diffs
            .map((d) => {
              const content = (d.evidence?.[0]?.content ?? {}) as Record<string, any>;
              const text = content.text ? ` "${String(content.text).slice(0, 80)}"` : '';
              const finding = d.findingId ? findingById.get(d.findingId) : undefined;
              const shots = finding?.evidence.filter((evidence) => evidence.type === 'screenshot') ?? [];
              const context =
                shots.find((evidence) => (evidence.content as Record<string, any>)?.kind === 'context') ??
                shots.find((evidence) => (evidence.content as Record<string, any>)?.kind === 'element');
              return `<tr>
                <td><code>${esc(content.elementLabel ?? content.element ?? '')}${esc(text)}</code><div class="muted">${esc(content.property ?? '')}</div></td>
                <td>${esc(d.expected)}</td>
                <td>${esc(d.actual)}</td>
                <td>${content.delta !== undefined ? esc(content.delta) : '—'}</td>
                <td>${diffThumb(context?.path, `${content.elementLabel ?? content.element ?? 'element'} — ${content.property ?? ''}`)}</td>
              </tr>`;
            })
            .join('')}</tbody>
        </table>`
        : `<p class="muted">${esc(l.designAllMatch)}</p>`;
      const compare =
        section.liveShot || section.designShot || section.spacingShot
          ? `<div class="evidence-grid design-compare">
            ${pathShot(section.liveShot, l.liveShot)}
            ${pathShot(section.designShot, l.designShot)}
            ${pathShot(section.spacingShot, l.designSpacing)}
            ${!section.designShot && section.liveShot ? `<p class="muted">${esc(l.designScreenshotMissing)}</p>` : ''}
          </div>`
          : '';
      return `<article class="panel design-section" data-design-target="${esc(section.target ?? '')}">
        <div class="design-head">
          <div><h3>${esc(section.name)}</h3><p class="muted"><code>${esc(section.key)}</code>${section.target ? ` · <span class="chip">${esc(section.target)}</span>` : ''}${section.viewport ? ` · <span class="chip">${esc(section.viewport)}</span>` : ''}${section.sourceFile ? ` · <code>${esc(section.sourceFile)}</code>` : ''}</p></div>
          <div class="design-score"><strong>${score}</strong><span>${section.matched}/${section.total} ${esc(l.matched)}${section.unknown ? ` · ${section.unknown} unknown` : ''}</span></div>
        </div>
        <div class="progress" aria-hidden="true"><span style="width:${section.score ?? 0}%"></span></div>
        ${compare ? `<details class="section-overview"><summary>${esc(l.sectionOverview)}</summary>${compare}</details>` : ''}
        ${diffs}
      </article>`;
    })
    .join('');

  return `${targetBar}${cards}`;
}

function reportDataJson(state: SessionState, groups: FindingGroup[]): string {
  const data = {
    session: state.session.id,
    generatedAt: state.report.generatedAt,
    groups: groups.map((g) => ({
      title: g.title,
      severity: g.severity,
      checkIds: g.checkIds,
      component: g.componentKey,
      occurrences: g.findings.map((f) => ({
        id: f.id,
        page: f.pageId,
        viewport: f.location.viewport.name,
        selector: f.location.selector ?? '',
        status: f.status,
        expected: String(f.expected ?? ''),
        actual: String(f.actual ?? ''),
        standard: f.standardRef,
        evidence: f.evidence.find((e) => e.type === 'screenshot')?.path ?? ''
      }))
    }))
  };
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function renderHtml(state: SessionState): string {
  const l = t(state.report.language);
  const parity = designParity(state);
  const contentFindings = state.findings.filter((f) => !f.checkId.startsWith('perfect-pixel.design.'));
  const groups = groupFindings(contentFindings);
  const counts: Record<string, number> = { blocker: 0, major: 0, minor: 0 };
  for (const f of contentFindings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;
  const occurrences = groups.reduce((sum, g) => sum + g.count, 0);
  const pagesCompleted = state.session.pages.filter((p) => p.status === 'completed').length;
  const pagesFailed = state.session.pages.filter((p) => p.status === 'failed').length;
  const categories = Array.from(new Set(groups.map((g) => g.category)));
  const pageIds = Array.from(new Set(groups.flatMap((g) => g.pageIds)));
  const viewports = Array.from(new Set(groups.flatMap((g) => g.viewports)));
  const statuses = Array.from(new Set(contentFindings.map((f) => f.status)));
  const designFallback = state.session.designSource?.fallbackUsed === true;

  const designBanner =
    designFallback && parity.sections.length === 0
      ? `<div class="banner warn"><strong>NEEDS_REVIEW</strong> ${esc(l.designNotEvaluated)}</div>`
      : '';

  const topGroups = groups.slice(0, 8);
  const topRows = topGroups
    .map(
      (g) => `<tr>
      <td>${badge('severity', g.severity)}</td>
      <td><strong>${esc(g.title)}</strong><div class="muted">${esc(g.componentKey)}</div></td>
      <td>${g.count}</td>
      <td>${g.viewports.map((v) => `<span class="chip">${esc(v)}</span>`).join('')}</td>
    </tr>`
    )
    .join('');

  const findingsHtml = groups.length
    ? groups.map((g, i) => groupCard(g, i, l)).join('\n')
    : `<p class="empty">${esc(l.noFindings)}</p>`;

  const option = (v: string) => `<option value="${esc(v)}">${esc(v)}</option>`;

  return `<!doctype html>
<html lang="${esc(state.report.language)}" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(l.title)} — ${esc(state.session.id)}</title>
<style>
:root{--bg:#f6f7f9;--surface:#fff;--surface-2:#fbfbfc;--text:#18181b;--muted:#71717a;--border:#e4e4e7;--accent:#4f46e5;--accent-soft:#eef2ff;--blocker:#dc2626;--major:#d97706;--minor:#2563eb;--ok:#16a34a;--warn-bg:#fffbeb;--warn-border:#fcd34d;--warn-text:#92400e;--shadow:0 1px 2px rgba(0,0,0,.04);--radius:14px}
[data-theme="dark"]{--bg:#0b0b0f;--surface:#141419;--surface-2:#18181f;--text:#e4e4e7;--muted:#a1a1aa;--border:#27272a;--accent:#818cf8;--accent-soft:#1e1b4b;--warn-bg:#2a2110;--warn-border:#92400e;--warn-text:#fde68a;--shadow:none}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg);color:var(--text);line-height:1.5;-webkit-font-smoothing:antialiased}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.82em;background:var(--surface-2);border:1px solid var(--border);border-radius:6px;padding:1px 5px;word-break:break-word}
button{font:inherit}
.topbar{position:sticky;top:0;z-index:20;display:flex;gap:16px;align-items:center;justify-content:space-between;padding:14px 24px;background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}
.brand{display:flex;gap:12px;align-items:center}
.brand-mark{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:var(--accent);color:#fff;font-weight:800;font-size:.8rem;letter-spacing:.04em}
.brand h1{font-size:1.02rem;margin:0;letter-spacing:-.01em}
.brand p{margin:1px 0 0;color:var(--muted);font-size:.78rem}
.actions{display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:9px;padding:7px 11px;font-size:.84rem;cursor:pointer;text-decoration:none}
.btn:hover{background:var(--surface-2);text-decoration:none}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.btn.ghost{background:transparent}
.tabs{display:flex;gap:4px;padding:10px 24px;background:var(--surface);border-bottom:1px solid var(--border);position:sticky;top:67px;z-index:19;overflow-x:auto}
.tabs button{border:0;background:transparent;color:var(--muted);padding:8px 13px;border-radius:8px;cursor:pointer;font-size:.9rem;white-space:nowrap}
.tabs button.active{background:var(--accent-soft);color:var(--accent);font-weight:600}
main{max-width:1180px;margin:0 auto;padding:24px}
section[hidden]{display:none}
.hero{display:grid;grid-template-columns:1.2fr 1fr;gap:22px;align-items:end;margin-bottom:18px}
.eyebrow{margin:0 0 6px;color:var(--muted);font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;font-weight:700}
.hero h2{font-size:clamp(1.5rem,3vw,2.1rem);line-height:1.15;margin:0 0 8px;letter-spacing:-.03em}
.hero p{margin:0;color:var(--muted);font-size:.9rem}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}
.kpi{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:14px;box-shadow:var(--shadow)}
.kpi strong{display:block;font-size:1.55rem;line-height:1.1;letter-spacing:-.02em}
.kpi span{display:block;color:var(--muted);font-size:.76rem;margin-top:4px}
.kpi.blocker strong{color:var(--blocker)}.kpi.major strong{color:var(--major)}.kpi.minor strong{color:var(--minor)}
.banner{padding:12px 14px;border-radius:12px;margin:0 0 18px;font-size:.88rem}
.banner.warn{background:var(--warn-bg);border:1px solid var(--warn-border);color:var(--warn-text)}
.grid-2{display:grid;grid-template-columns:1.35fr .65fr;gap:16px}
.panel{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:18px;margin-bottom:16px;box-shadow:var(--shadow)}
.panel h3{font-size:.95rem;margin:0 0 12px;letter-spacing:-.01em}
.panel p{margin:0 0 10px}
.table{width:100%;border-collapse:collapse}
.table th,.table td{padding:9px 10px;border-bottom:1px solid var(--border);text-align:left;font-size:.86rem;vertical-align:top}
.table th{color:var(--muted);font-size:.75rem;text-transform:uppercase;letter-spacing:.06em;font-weight:700}
.table tr:last-child td{border-bottom:0}
.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.72rem;font-weight:700;border:1px solid var(--border);white-space:nowrap}
.badge.severity-blocker{background:var(--blocker);color:#fff;border-color:transparent}
.badge.severity-major{background:var(--major);color:#fff;border-color:transparent}
.badge.severity-minor{background:var(--minor);color:#fff;border-color:transparent}
.badge.status-qa_done,.badge.status-completed,.badge.status-pass{background:var(--ok);color:#fff;border-color:transparent}
.badge.status-qa_rejected,.badge.status-failed{background:var(--blocker);color:#fff;border-color:transparent}
.chip{display:inline-block;padding:2px 7px;border-radius:999px;background:var(--surface-2);border:1px solid var(--border);color:var(--muted);font-size:.72rem;font-weight:600;white-space:nowrap}
.chips{display:flex;gap:4px;flex-wrap:wrap}
.filters{position:sticky;top:117px;z-index:15;display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:10px;margin-bottom:14px;background:color-mix(in srgb,var(--surface) 94%,transparent);backdrop-filter:blur(10px);border:1px solid var(--border);border-radius:12px}
.filters input,.filters select{padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:.84rem}
.filters input{flex:1;min-width:200px}
.group{background:var(--surface);border:1px solid var(--border);border-left:4px solid var(--border);border-radius:12px;margin-bottom:10px;box-shadow:var(--shadow);overflow:hidden}
.group[data-severity="blocker"]{border-left-color:var(--blocker)}
.group[data-severity="major"]{border-left-color:var(--major)}
.group[data-severity="minor"]{border-left-color:var(--minor)}
.group-toggle{display:flex;gap:10px;align-items:center;width:100%;padding:13px 14px;background:transparent;border:0;color:var(--text);cursor:pointer;text-align:left}
.group-toggle:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.group-title{font-weight:700;flex:1;min-width:180px;letter-spacing:-.01em}
.count{display:inline-grid;place-items:center;min-width:28px;height:26px;padding:0 8px;border-radius:999px;background:var(--surface-2);border:1px solid var(--border);font-weight:700;font-size:.8rem}
.chevron{transition:transform .15s;color:var(--muted)}
.group-toggle[aria-expanded="true"] .chevron{transform:rotate(90deg)}
.group-body{padding:0 16px 16px;border-top:1px solid var(--border)}
.summary{display:grid;grid-template-columns:1fr 1.4fr;gap:16px;margin:14px 0}
.summary .label{display:block;color:var(--muted);font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;font-weight:700;margin-bottom:3px}
.summary .actual{font-size:.86rem;word-break:break-word}
.meta{display:flex;gap:14px;flex-wrap:wrap;color:var(--muted);font-size:.8rem;margin:0 0 14px}
.meta span{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.evidence-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:12px 0}
.shot{margin:0;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:8px}
.shot-open{display:block;width:100%;border:0;padding:0;background:transparent;cursor:zoom-in;border-radius:7px;overflow:hidden}
.shot img{display:block;width:100%;max-height:220px;object-fit:contain;background:var(--surface)}
.shot figcaption{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;color:var(--muted);font-size:.74rem}
.shot-label{font-weight:700;color:var(--text)}
details{margin:10px 0}
summary{cursor:pointer;color:var(--muted);font-size:.84rem}
.occurrences{list-style:none;margin:8px 0;padding:0;display:grid;gap:6px}
.occ{padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2)}
.occ-main{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.occ-meta{color:var(--muted);font-size:.75rem;margin-top:3px}
.group-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
.timeline{margin:8px 0;padding-left:20px;font-size:.84rem}
.timeline li{margin:5px 0}
.muted{color:var(--muted)}
.empty{color:var(--muted);padding:18px;text-align:center}
.checklist{display:grid;gap:8px}
.check{display:flex;gap:9px;align-items:flex-start;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2);font-size:.86rem}
.check input{margin-top:3px}
.scope ul{margin:8px 0 0;padding-left:20px;color:var(--muted);font-size:.88rem}
.design-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}
.design-targets{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}
.design-targets button{border:1px solid var(--border);background:var(--surface);color:var(--muted);border-radius:999px;padding:6px 11px;font-size:.8rem;cursor:pointer}
.design-targets button.active{background:var(--accent);border-color:var(--accent);color:#fff}
.design-compare{margin:10px 0}
.design-head h3{margin:0 0 2px}
.design-score{text-align:right;min-width:100px}
.design-score strong{display:block;font-size:1.7rem;letter-spacing:-.02em}
.design-score span{color:var(--muted);font-size:.76rem}
.progress{height:8px;background:var(--surface-2);border:1px solid var(--border);border-radius:999px;overflow:hidden;margin:12px 0 14px}
.progress span{display:block;height:100%;background:var(--accent)}
.diff-table td{white-space:normal}
.diff-thumb-btn{border:1px solid var(--border);border-radius:8px;padding:2px;background:var(--surface);cursor:zoom-in}
.diff-thumb{display:block;width:120px;height:74px;object-fit:contain;border-radius:6px;background:var(--surface-2)}
.design-empty{max-width:760px}
.lightbox{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:24px;background:rgba(0,0,0,.72);backdrop-filter:blur(6px)}
.lightbox[hidden]{display:none}
.lightbox img{max-width:94vw;max-height:84vh;border-radius:10px;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.lightbox p{color:#fff;max-width:80vw;text-align:center;font-size:.85rem;margin:10px 0 0}
.lightbox-close{position:fixed;top:18px;right:20px;border:0;background:rgba(255,255,255,.15);color:#fff;width:38px;height:38px;border-radius:999px;font-size:1.3rem;cursor:pointer}
footer{padding:28px;text-align:center;color:var(--muted);font-size:.8rem}
@media(max-width:900px){.hero,.grid-2{grid-template-columns:1fr}.kpis{grid-template-columns:repeat(3,1fr)}.filters{position:static}.tabs{position:static}}
@media(max-width:640px){main{padding:16px}.topbar{padding:12px 16px;align-items:flex-start}.actions{width:100%}.summary{grid-template-columns:1fr}.evidence-grid{grid-template-columns:1fr}.group-toggle{flex-wrap:wrap}.count{margin-left:auto}.kpis{grid-template-columns:repeat(2,1fr)}}
@media print{.topbar,.tabs,.filters,.actions,.group-actions,.lightbox{display:none!important}body{background:#fff}.panel,.group{box-shadow:none;break-inside:avoid}.group-body{display:block!important}section[hidden]{display:block!important}}
</style>
</head>
<body>
<header class="topbar">
  <div class="brand">
    <span class="brand-mark">QA</span>
    <div><h1>${esc(l.title)}</h1><p>${esc(l.session)}: ${esc(state.session.id)} · ${esc(l.generated)}: ${esc(state.report.generatedAt)}</p></div>
  </div>
  <div class="actions">
    <button type="button" class="btn" id="exportCsv">${esc(l.exportCsv)}</button>
    <button type="button" class="btn" id="printBtn">${esc(l.print)}</button>
    <button type="button" class="btn" id="themeToggle" aria-label="${esc(l.toggleTheme)}">◐</button>
  </div>
</header>
<nav class="tabs" aria-label="Report sections">
  <button class="active" data-tab="overview">${esc(l.overview)}</button>
  <button data-tab="findings">${esc(l.rootCauses)} (${groups.length})</button>
  <button data-tab="design">${esc(l.designParity)} (${parity.sections.length})</button>
  <button data-tab="pages">${esc(l.pages)} (${state.session.pages.length})</button>
  <button data-tab="retest">${esc(l.retest)} (${(state.retestRounds ?? []).length})</button>
  <button data-tab="scope">${esc(l.scope)}</button>
</nav>
<main>
  <section id="overview">
    ${designBanner}
    <div class="hero">
      <div>
        <p class="eyebrow">${esc(l.preview)} / ${esc(l.design)}</p>
        <h2>${esc(state.session.pages[0]?.id ?? 'QA')} · ${esc(state.session.previewSource.kind)}</h2>
        <p>${esc(state.session.previewSource.url ?? state.session.previewSource.localUrl ?? state.session.previewSource.environment ?? '')} · ${esc(l.language)}: ${esc(state.report.language)}</p>
      </div>
      <div class="kpis">
        <div class="kpi"><strong>${state.findings.length}</strong><span>${esc(l.total)}</span></div>
        <div class="kpi"><strong>${groups.length}</strong><span>${esc(l.rootCauses)}</span></div>
        <div class="kpi"><strong>${occurrences}</strong><span>${esc(l.occurrences)}</span></div>
        <div class="kpi blocker"><strong>${counts.blocker}</strong><span>${esc(l.blocker)}</span></div>
        <div class="kpi"><strong>${pagesCompleted}</strong><span>${esc(l.pagesCompleted)}</span></div>
      </div>
    </div>
    <div class="grid-2">
      <div class="panel">
        <h3>${esc(l.topRootCauses)}</h3>
        <table class="table"><thead><tr><th>${esc(l.severity)}</th><th>${esc(l.rootCause)}</th><th>${esc(l.occurrences)}</th><th>${esc(l.viewports)}</th></tr></thead><tbody>${topRows}</tbody></table>
      </div>
      <div class="panel">
        <h3>${esc(l.coverage)}</h3>
        <p>Phase 1: ${state.report.phaseCoverage.phase1.map((g) => `<span class="chip">${esc(g)}</span>`).join(' ')}</p>
        <p class="muted">${esc(l.phase2NotRun)}</p>
        <p><strong>${esc(l.design)}</strong> ${esc(state.session.designSource?.kind ?? 'none')}${designFallback ? ` · <span class="chip">fallback</span>` : ''}</p>
        <p><strong>${esc(l.preview)}</strong> ${esc(state.session.previewSource.kind)}</p>
      </div>
    </div>
    <div class="panel">
      <h3>${esc(l.pages)}</h3>
      <table class="table"><thead><tr><th>${esc(l.page)}</th><th>${esc(l.status)}</th><th>${esc(l.viewport)}</th><th>${esc(l.url)}</th><th>${esc(l.findingsCount)}</th></tr></thead><tbody>${pagesRows(state)}</tbody></table>
    </div>
    <div class="panel">
      <h3>${esc(l.manualChecklist)}</h3>
      <p class="muted">${esc(l.checklistHint)}</p>
      <div class="checklist">${checklistHtml(state, l)}</div>
    </div>
  </section>

  <section id="findings" hidden>
    <div class="filters">
      <input type="search" id="search" placeholder="${esc(l.search)}" aria-label="${esc(l.search)}" />
      <select id="fSeverity" aria-label="${esc(l.filterSeverity)}"><option value="">${esc(l.filterSeverity)}: ${esc(l.all)}</option>${['blocker', 'major', 'minor'].map(option).join('')}</select>
      <select id="fStatus" aria-label="${esc(l.filterStatus)}"><option value="">${esc(l.filterStatus)}: ${esc(l.all)}</option>${statuses.map(option).join('')}</select>
      <select id="fCategory" aria-label="${esc(l.filterCategory)}"><option value="">${esc(l.filterCategory)}: ${esc(l.all)}</option>${categories.map(option).join('')}</select>
      <select id="fPage" aria-label="${esc(l.filterPage)}"><option value="">${esc(l.filterPage)}: ${esc(l.all)}</option>${pageIds.map(option).join('')}</select>
      <select id="fViewport" aria-label="${esc(l.viewports)}"><option value="">${esc(l.viewports)}: ${esc(l.all)}</option>${viewports.map(option).join('')}</select>
      <button type="button" class="btn" id="expandAll">${esc(l.expandAll)}</button>
      <button type="button" class="btn" id="collapseAll">${esc(l.collapseAll)}</button>
    </div>
    <div id="findingList">${findingsHtml}</div>
  </section>

  <section id="pages" hidden>
    <div class="panel">
      <h3>${esc(l.pages)}</h3>
      <table class="table"><thead><tr><th>${esc(l.page)}</th><th>${esc(l.status)}</th><th>${esc(l.viewport)}</th><th>${esc(l.url)}</th><th>${esc(l.findingsCount)}</th></tr></thead><tbody>${pagesRows(state)}</tbody></table>
    </div>
  </section>

  <section id="design" hidden>${designParityHtml(state, l)}</section>

  <section id="retest" hidden><div class="panel"><h3>${esc(l.retest)}</h3>${retestHtml(state, l)}</div></section>
  <section id="scope" hidden><div class="panel scope"><h3>${esc(l.scopeTitle)}</h3>${scopeHtml(l)}</div></section>
</main>
<footer>${esc(l.footer)}</footer>
<div id="lightbox" class="lightbox" hidden>
  <button type="button" class="lightbox-close" id="lightboxClose" aria-label="Close">×</button>
  <div><img id="lightboxImg" alt="" /><p id="lightboxCaption"></p></div>
</div>
<script type="application/json" id="reportData">${reportDataJson(state, groups)}</script>
<script>
(function(){
  var root=document.documentElement;
  try{var saved=localStorage.getItem('uiux-theme');if(saved)root.setAttribute('data-theme',saved);}catch(e){}
  document.getElementById('themeToggle').addEventListener('click',function(){
    var next=root.getAttribute('data-theme')==='dark'?'light':'dark';
    root.setAttribute('data-theme',next);
    try{localStorage.setItem('uiux-theme',next);}catch(e){}
  });
  document.getElementById('printBtn').addEventListener('click',function(){window.print();});
  var tabs=document.querySelectorAll('.tabs button');
  tabs.forEach(function(btn){btn.addEventListener('click',function(){
    tabs.forEach(function(b){b.classList.remove('active');});
    btn.classList.add('active');
    document.querySelectorAll('main section').forEach(function(s){s.hidden=s.id!==btn.dataset.tab;});
  });});
  function toggleGroup(btn, open){
    var body=btn.nextElementSibling;
    btn.setAttribute('aria-expanded',String(open));
    if(body) body.hidden=!open;
  }
  document.querySelectorAll('.group-toggle').forEach(function(btn){
    btn.addEventListener('click',function(){toggleGroup(btn,btn.getAttribute('aria-expanded')!=='true');});
  });
  document.getElementById('expandAll').addEventListener('click',function(){
    document.querySelectorAll('.group').forEach(function(g){var b=g.querySelector('.group-toggle');if(b&&!g.hidden)toggleGroup(b,true);});
  });
  document.getElementById('collapseAll').addEventListener('click',function(){
    document.querySelectorAll('.group').forEach(function(g){var b=g.querySelector('.group-toggle');if(b)toggleGroup(b,false);});
  });
  var search=document.getElementById('search');
  var selects=['fSeverity','fStatus','fCategory','fPage','fViewport'].map(function(id){return document.getElementById(id);});
  function apply(){
    var q=(search.value||'').toLowerCase();
    var sev=selects[0].value,st=selects[1].value,cat=selects[2].value,pg=selects[3].value,vp=selects[4].value;
    document.querySelectorAll('.group').forEach(function(el){
      var ok=(!q||el.dataset.search.indexOf(q)>=0)
        &&(!sev||el.dataset.severity===sev)
        &&(!st||el.dataset.statuses.split(' ').indexOf(st)>=0)
        &&(!cat||el.dataset.category===cat)
        &&(!pg||el.dataset.pages.split(' ').indexOf(pg)>=0)
        &&(!vp||el.dataset.viewports.split(' ').indexOf(vp)>=0);
      el.hidden=!ok;
    });
  }
  search.addEventListener('input',apply);
  selects.forEach(function(s){s.addEventListener('change',apply);});
  var lb=document.getElementById('lightbox'), lbImg=document.getElementById('lightboxImg'), lbCap=document.getElementById('lightboxCaption');
  document.querySelectorAll('.shot-open').forEach(function(btn){btn.addEventListener('click',function(){
    lbImg.src=btn.dataset.full; lbCap.textContent=btn.dataset.caption||''; lb.hidden=false;
  });});
  function closeLb(){lb.hidden=true;lbImg.src='';}
  document.getElementById('lightboxClose').addEventListener('click',closeLb);
  lb.addEventListener('click',function(e){if(e.target===lb)closeLb();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!lb.hidden)closeLb();});
  var targetButtons=document.querySelectorAll('.design-targets button');
  targetButtons.forEach(function(btn){btn.addEventListener('click',function(){
    targetButtons.forEach(function(b){b.classList.remove('active');});
    btn.classList.add('active');
    var target=btn.dataset.designTarget||'';
    document.querySelectorAll('.design-section').forEach(function(el){
      el.hidden=!!target&&el.dataset.designTarget!==target;
    });
  });});
  document.querySelectorAll('.copy-btn').forEach(function(btn){btn.addEventListener('click',function(){
    var text=btn.dataset.copy||'';
    function done(){var old=btn.textContent;btn.textContent='${esc(l.copied)}';setTimeout(function(){btn.textContent=old;},1400);}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done).catch(done);}
    else{var ta=document.createElement('textarea');ta.value=text;document.body.append(ta);ta.select();try{document.execCommand('copy');}catch(e){}ta.remove();done();}
  });});
  var data=JSON.parse(document.getElementById('reportData').textContent);
  function csvSafe(v){var s=String(v==null?'':v).replace(/\\r?\\n/g,' ');if(/^[\\s]*[=+\\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
  document.getElementById('exportCsv').addEventListener('click',function(){
    var rows=[['Group','Severity','Checks','Component','Page','Viewport','Status','Selector','Finding ID','Expected','Actual','Standard','Evidence']];
    data.groups.forEach(function(g){g.occurrences.forEach(function(o){rows.push([g.title,g.severity,g.checkIds.join('; '),g.component,o.page,o.viewport,o.status,o.selector,o.id,o.expected,o.actual,o.standard,o.evidence]);});});
    var content='\\uFEFF'+rows.map(function(r){return r.map(csvSafe).join(',');}).join('\\r\\n');
    var u=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
    var a=document.createElement('a');a.href=u;a.download='uiux-findings-${esc(state.session.id)}.csv';document.body.append(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},1500);
  });
  var checkKey='uiux-checklist-${esc(state.session.id)}';
  var checks=[].slice.call(document.querySelectorAll('[data-check]'));
  try{var savedChecks=JSON.parse(localStorage.getItem(checkKey)||'[]');checks.forEach(function(c){c.checked=!!savedChecks[Number(c.dataset.check)];});}catch(e){}
  checks.forEach(function(c){c.addEventListener('change',function(){
    var state=checks.map(function(x){return !!x.checked;});try{localStorage.setItem(checkKey,JSON.stringify(state));}catch(e){}
  });});
})();
</script>
</body>
</html>`;
}