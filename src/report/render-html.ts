import path from 'node:path';
import type { Finding, SessionState } from '../types/domain.js';
import { t } from './i18n.js';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function badge(kind: string, value: string): string {
  return `<span class="badge ${esc(kind)}-${esc(value)}">${esc(value)}</span>`;
}

function shotSrc(e: { path?: string }): string {
  return e.path ? `evidence/${esc(path.basename(e.path))}` : '';
}

function evidenceHtml(f: Finding): string {
  if (!f.evidence.length) return '<p class="muted">No evidence</p>';
  const kind = (e: { content?: unknown }) => (e.content as Record<string, unknown> | undefined)?.kind;
  const shots = f.evidence.filter((e) => e.type === 'screenshot');
  const live = shots.find((e) => kind(e) === 'live');
  const design = shots.find((e) => kind(e) === 'design');
  const elements = shots.filter((e) => kind(e) === 'element');
  const others = f.evidence.filter((e) => e.type !== 'screenshot');

  let html = '';
  if (live && design) {
    html += `<div class="comparison">
      <figure><img src="${shotSrc(live)}" alt="Live screenshot" loading="lazy" /><figcaption>Live</figcaption></figure>
      <figure><img src="${shotSrc(design)}" alt="Design screenshot" loading="lazy" /><figcaption>Design</figcaption></figure>
    </div>`;
  } else if (live) {
    html += `<figure class="single-shot"><img src="${shotSrc(live)}" alt="Live screenshot" loading="lazy" /><figcaption>Live</figcaption></figure>`;
  }
  for (const el of elements) {
    html += `<figure class="single-shot"><img src="${shotSrc(el)}" alt="Element screenshot" loading="lazy" /><figcaption>${esc((el.content as Record<string, unknown>)?.selector ?? 'element')}</figcaption></figure>`;
  }
  for (const e of others) {
    const content = e.content !== undefined ? `<pre class="evidence-content">${esc(JSON.stringify(e.content, null, 2))}</pre>` : '';
    html += `<div class="evidence-item"><div><strong>${esc(e.type)}</strong> <span class="muted">${esc(e.capturedAt)} · ${esc(e.source ?? '')}</span>${content}</div></div>`;
  }
  return html;
}

function historyHtml(f: Finding): string {
  return `<ol class="timeline">${f.history
    .map(
      (h) =>
        `<li><span class="muted">${esc(h.at)}</span> · <strong>${esc(h.actor)}</strong> ${esc(h.from)} → ${esc(h.to)}${h.reason ? `<div class="muted">${esc(h.reason)}</div>` : ''}</li>`
    )
    .join('')}</ol>`;
}

function findingCard(f: Finding, l: ReturnType<typeof t>): string {
  const search = `${f.id} ${f.title} ${f.checkId}`.toLowerCase();
  return `<article class="finding" data-severity="${esc(f.severity)}" data-status="${esc(f.status)}" data-category="${esc(f.category)}" data-page="${esc(f.pageId)}" data-search="${esc(search)}">
  <button class="finding-toggle" aria-expanded="false">
    ${badge('severity', f.severity)} ${badge('category', f.category)}
    <span class="finding-title">${esc(f.title)}</span>
    <code class="finding-id">${esc(f.id)}</code>
    ${badge('status', f.status)}
    <span class="chevron" aria-hidden="true">▸</span>
  </button>
  <div class="finding-body" hidden>
    ${f.description ? `<p class="finding-desc">${esc(f.description)}</p>` : ''}
    <dl class="kv">
      <dt>${esc(l.expected)}</dt><dd>${esc(f.expected)}</dd>
      <dt>${esc(l.actual)}</dt><dd>${esc(f.actual)}</dd>
      <dt>${esc(l.standard)}</dt><dd><a href="${esc(f.standardRef)}" rel="noreferrer">${esc(f.standardRef)}</a></dd>
      <dt>${esc(l.location)}</dt><dd>${esc(f.location.selector ?? '')} · ${esc(f.location.viewport.name)} ${esc(f.location.viewport.width)}×${esc(f.location.viewport.height)}${f.location.url ? ` · <a href="${esc(f.location.url)}">${esc(f.location.url)}</a>` : ''}</dd>
      <dt>Check</dt><dd><code>${esc(f.checkId)}</code> · ${esc(l.page)}: ${esc(f.pageId)}</dd>
    </dl>
    ${f.reproductionSteps?.length ? `<h4>${esc(l.reproduction)}</h4><ol>${f.reproductionSteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    <h4>${esc(l.evidence)}</h4>${evidenceHtml(f)}
    <h4>${esc(l.history)}</h4>${historyHtml(f)}
  </div>
</article>`;
}

export function renderHtml(state: SessionState): string {
  const l = t(state.report.language);
  const counts: Record<string, number> = { blocker: 0, major: 0, minor: 0 };
  for (const f of state.findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;
  const pagesPassed = state.session.pages.filter((p) => p.status === 'completed').length;
  const pagesFailed = state.session.pages.filter((p) => p.status === 'failed').length;
  const categories = Array.from(new Set(state.findings.map((f) => f.category)));
  const pageIds = Array.from(new Set(state.findings.map((f) => f.pageId)));
  const statuses = Array.from(new Set(state.findings.map((f) => f.status)));

  const designBanner = state.session.designSource.fallbackUsed
    ? `<div class="banner warn">${esc(l.designFallback)} (${esc(state.session.designSource.kind)})</div>`
    : '';

  const findingsHtml = state.findings.length
    ? state.findings.map((f) => findingCard(f, l)).join('\n')
    : `<p class="empty">${esc(l.noFindings)}</p>`;

  const pagesRows = state.session.pages
    .map(
      (p) => `<tr>
      <td>${esc(p.id)}</td>
      <td>${badge('status', p.status)}</td>
      <td>${esc(p.viewport.name)} ${esc(p.viewport.width)}×${esc(p.viewport.height)}</td>
      <td><a href="${esc(p.url)}">${esc(p.url)}</a></td>
      <td>${state.findings.filter((f) => f.pageId === p.id).length}</td>
    </tr>`
    )
    .join('\n');

  const retestHtml = (state.retestRounds ?? []).length
    ? (state.retestRounds ?? [])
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
        .join('\n')
    : `<p class="empty">${esc(l.noRetest)}</p>`;

  const option = (v: string) => `<option value="${esc(v)}">${esc(v)}</option>`;

  return `<!doctype html>
<html lang="${esc(state.report.language)}" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(l.title)} — ${esc(state.session.id)}</title>
<style>
:root{--bg:#f6f7f9;--panel:#fff;--text:#111827;--muted:#6b7280;--border:#e5e7eb;--accent:#4f46e5;--blocker:#dc2626;--major:#d97706;--minor:#2563eb;--pass:#16a34a;--fail:#dc2626;--warn-bg:#fef3c7;--warn-text:#92400e}
[data-theme="dark"]{--bg:#0f172a;--panel:#1e293b;--text:#e5e7eb;--muted:#94a3b8;--border:#334155;--accent:#818cf8;--warn-bg:#78350f;--warn-text:#fde68a}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:var(--bg);color:var(--text);line-height:1.5}
a{color:var(--accent)}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.85em}
.topbar{position:sticky;top:0;z-index:10;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:14px 20px;background:var(--panel);border-bottom:1px solid var(--border)}
.topbar h1{font-size:1.15rem;margin:0}
.meta{color:var(--muted);font-size:.85rem}
.tabs{display:flex;gap:4px;padding:8px 20px;background:var(--panel);border-bottom:1px solid var(--border);position:sticky;top:56px;z-index:9;overflow-x:auto}
.tabs button{border:1px solid transparent;background:transparent;color:var(--muted);padding:8px 14px;border-radius:8px;cursor:pointer;font-size:.95rem;white-space:nowrap}
.tabs button.active{background:var(--accent);color:#fff}
.tabs button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
main{max-width:1100px;margin:0 auto;padding:20px}
section[hidden]{display:none}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}
.card{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:14px}
.card .num{font-size:1.8rem;font-weight:700}
.card .label{color:var(--muted);font-size:.85rem}
.card.blocker .num{color:var(--blocker)}.card.major .num{color:var(--major)}.card.minor .num{color:var(--minor)}
.banner{padding:10px 14px;border-radius:10px;margin-bottom:14px}
.banner.warn{background:var(--warn-bg);color:var(--warn-text)}
.panel{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:16px}
.filters{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px}
.filters input,.filters select{padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--panel);color:var(--text)}
.filters input{flex:1;min-width:200px}
.finding{background:var(--panel);border:1px solid var(--border);border-radius:12px;margin-bottom:10px;overflow:hidden}
.finding-toggle{display:flex;flex-wrap:wrap;gap:8px;align-items:center;width:100%;padding:12px 14px;background:transparent;border:0;color:var(--text);cursor:pointer;text-align:left}
.finding-toggle:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.finding-title{font-weight:600;flex:1;min-width:180px}
.finding-id{color:var(--muted)}
.chevron{transition:transform .15s}
.finding-toggle[aria-expanded="true"] .chevron{transform:rotate(90deg)}
.finding-body{padding:0 14px 14px;border-top:1px solid var(--border)}
.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.75rem;font-weight:600;border:1px solid var(--border)}
.badge.severity-blocker{background:var(--blocker);color:#fff;border-color:transparent}
.badge.severity-major{background:var(--major);color:#fff;border-color:transparent}
.badge.severity-minor{background:var(--minor);color:#fff;border-color:transparent}
.badge.status-qa_done,.badge.status-completed,.badge.status-pass{background:var(--pass);color:#fff;border-color:transparent}
.badge.status-qa_rejected,.badge.status-failed{background:var(--fail);color:#fff;border-color:transparent}
.kv{display:grid;grid-template-columns:140px 1fr;gap:6px 12px;margin:12px 0}
.kv dt{color:var(--muted)}
.kv dd{margin:0}
.evidence-item{display:flex;gap:12px;margin:10px 0;align-items:flex-start}
.evidence-img{max-width:280px;border:1px solid var(--border);border-radius:8px}
.comparison{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
.comparison figure,.single-shot{margin:0}
.comparison img,.single-shot img{max-width:100%;border:1px solid var(--border);border-radius:8px}
.comparison figcaption,.single-shot figcaption{color:var(--muted);font-size:.8rem;margin-top:4px}
.finding-desc{margin:12px 0}
@media(max-width:640px){.comparison{grid-template-columns:1fr}}
.evidence-content{background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:10px;overflow:auto;max-height:260px;font-size:.8rem}
.timeline{margin:8px 0;padding-left:20px}
.timeline li{margin:6px 0}
.muted{color:var(--muted)}
.empty{color:var(--muted);padding:20px;text-align:center}
table{width:100%;border-collapse:collapse}
th,td{padding:8px 10px;border-bottom:1px solid var(--border);text-align:left;font-size:.9rem}
th{color:var(--muted);font-weight:600}
.round{margin-bottom:14px}
footer{padding:20px;text-align:center;color:var(--muted);font-size:.85rem}
.theme-btn{border:1px solid var(--border);background:var(--panel);color:var(--text);border-radius:8px;padding:6px 10px;cursor:pointer}
@media(max-width:640px){.kv{grid-template-columns:1fr}.tabs{top:auto;position:static}}
</style>
</head>
<body>
<header class="topbar">
  <div>
    <h1>${esc(l.title)}</h1>
    <div class="meta">${esc(l.session)}: ${esc(state.session.id)} · ${esc(l.generated)}: ${esc(state.report.generatedAt)} · ${esc(l.language)}: ${esc(state.report.language)}</div>
  </div>
  <button class="theme-btn" id="themeToggle" aria-label="${esc(l.toggleTheme)}">◐ ${esc(l.toggleTheme)}</button>
</header>
<nav class="tabs" aria-label="Report sections">
  <button class="active" data-tab="overview">${esc(l.overview)}</button>
  <button data-tab="findings">${esc(l.findings)} (${state.findings.length})</button>
  <button data-tab="pages">${esc(l.pages)} (${state.session.pages.length})</button>
  <button data-tab="retest">${esc(l.retest)} (${(state.retestRounds ?? []).length})</button>
</nav>
<main>
  <section id="overview">
    ${designBanner}
    <div class="cards">
      <div class="card"><div class="num">${state.findings.length}</div><div class="label">${esc(l.total)}</div></div>
      <div class="card blocker"><div class="num">${counts.blocker}</div><div class="label">${esc(l.blocker)}</div></div>
      <div class="card major"><div class="num">${counts.major}</div><div class="label">${esc(l.major)}</div></div>
      <div class="card minor"><div class="num">${counts.minor}</div><div class="label">${esc(l.minor)}</div></div>
      <div class="card"><div class="num">${pagesPassed}</div><div class="label">${esc(l.pagesPassed)}</div></div>
      <div class="card"><div class="num">${pagesFailed}</div><div class="label">${esc(l.pagesFailed)}</div></div>
    </div>
    <div class="panel">
      <h2>${esc(l.phaseCoverage)}</h2>
      <p>Phase 1: ${state.report.phaseCoverage.phase1.map((g) => badge('category', g)).join(' ')}</p>
      <p class="muted">${esc(l.phase2NotRun)}</p>
    </div>
    <div class="panel">
      <h2>${esc(l.preview)} / ${esc(l.design)}</h2>
      <dl class="kv">
        <dt>${esc(l.preview)}</dt><dd>${esc(state.session.previewSource.kind)}: ${esc(state.session.previewSource.url ?? state.session.previewSource.localUrl ?? state.session.previewSource.environment ?? '')}</dd>
        <dt>${esc(l.design)}</dt><dd>${esc(state.session.designSource.kind)}${state.session.designSource.ref ? ` · <a href="${esc(state.session.designSource.ref)}">${esc(state.session.designSource.ref)}</a>` : ''}${state.session.designSource.fallbackUsed ? ' · fallback' : ''}</dd>
      </dl>
    </div>
  </section>

  <section id="findings" hidden>
    <div class="filters">
      <input type="search" id="search" placeholder="${esc(l.search)}" aria-label="${esc(l.search)}" />
      <select id="fSeverity" aria-label="${esc(l.filterSeverity)}"><option value="">${esc(l.filterSeverity)}: ${esc(l.all)}</option>${['blocker', 'major', 'minor'].map(option).join('')}</select>
      <select id="fStatus" aria-label="${esc(l.filterStatus)}"><option value="">${esc(l.filterStatus)}: ${esc(l.all)}</option>${statuses.map(option).join('')}</select>
      <select id="fCategory" aria-label="${esc(l.filterCategory)}"><option value="">${esc(l.filterCategory)}: ${esc(l.all)}</option>${categories.map(option).join('')}</select>
      <select id="fPage" aria-label="${esc(l.filterPage)}"><option value="">${esc(l.filterPage)}: ${esc(l.all)}</option>${pageIds.map(option).join('')}</select>
    </div>
    <div id="findingList">${findingsHtml}</div>
  </section>

  <section id="pages" hidden>
    <div class="panel">
      <table>
        <thead><tr><th>${esc(l.page)}</th><th>${esc(l.status)}</th><th>${esc(l.viewport)}</th><th>${esc(l.url)}</th><th>${esc(l.findingsCount)}</th></tr></thead>
        <tbody>${pagesRows}</tbody>
      </table>
    </div>
  </section>

  <section id="retest" hidden>
    <div class="panel">${retestHtml}</div>
  </section>
</main>
<footer>${esc(l.footer)}</footer>
<script>
(function(){
  var root=document.documentElement;
  try{var saved=localStorage.getItem('uiux-theme');if(saved)root.setAttribute('data-theme',saved);}catch(e){}
  document.getElementById('themeToggle').addEventListener('click',function(){
    var next=root.getAttribute('data-theme')==='dark'?'light':'dark';
    root.setAttribute('data-theme',next);
    try{localStorage.setItem('uiux-theme',next);}catch(e){}
  });
  var tabs=document.querySelectorAll('.tabs button');
  tabs.forEach(function(btn){btn.addEventListener('click',function(){
    tabs.forEach(function(b){b.classList.remove('active');});
    btn.classList.add('active');
    document.querySelectorAll('main section').forEach(function(s){s.hidden=s.id!==btn.dataset.tab;});
  });});
  document.querySelectorAll('.finding-toggle').forEach(function(btn){btn.addEventListener('click',function(){
    var body=btn.nextElementSibling;var open=btn.getAttribute('aria-expanded')==='true';
    btn.setAttribute('aria-expanded',String(!open));body.hidden=open;
  });});
  var search=document.getElementById('search');
  var selects=['fSeverity','fStatus','fCategory','fPage'].map(function(id){return document.getElementById(id);});
  function apply(){
    var q=(search.value||'').toLowerCase();
    var sev=selects[0].value,st=selects[1].value,cat=selects[2].value,pg=selects[3].value;
    document.querySelectorAll('.finding').forEach(function(el){
      var ok=(!q||el.dataset.search.indexOf(q)>=0)&&(!sev||el.dataset.severity===sev)&&(!st||el.dataset.status===st)&&(!cat||el.dataset.category===cat)&&(!pg||el.dataset.page===pg);
      el.style.display=ok?'':'none';
    });
  }
  search.addEventListener('input',apply);
  selects.forEach(function(s){s.addEventListener('change',apply);});
})();
</script>
</body>
</html>`;
}