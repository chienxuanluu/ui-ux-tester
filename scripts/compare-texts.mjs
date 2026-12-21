#!/usr/bin/env node
// So typography Figma vs demo cho MỌI text, gộp lỗi cùng loại, phát hiện chính tả và lệch kiểu "token toàn trang".
//
// Dùng:
//   node scripts/compare-texts.mjs --figma RUN/figma/<frame>/texts.json \
//        --demo RUN/styles-hero.json [--demo RUN/styles-about.json ...] \
//        [--wireframe] [--out RUN/compare-<frame>.json]
//
// --figma : texts.json do figma-fetch.mjs sinh (hoặc cùng định dạng).
// --demo  : output của references/collect-styles.js (mỗi file một section; nhận cả mảng items trần).
// --wireframe : bỏ qua font-family (task có chữ "Wireframe").
//
// Kết quả (--out, mặc định in ra stdout):
// {
//   summary: { figma_texts, demo_texts, matched, groups, spelling, missing },
//   groups:   [{ kind, prop, design, demo, count, sections, global, examples: [{ text, section, figma_rect, demo_rect, demo_sel }] }],
//   spelling: [{ section, design, demo, figma_rect, demo_rect }],
//   missing:  [{ section, text, figma_rect }],     // text có trong Figma, không tìm thấy trên demo
//   notes:    [{ kind, ... }]                       // lệch nhỏ / line-height Auto / alpha — không tạo bug
// }
// Ngưỡng: font-size > 1px, line-height > 0.05em, letter-spacing > 0.5px, weight khác, màu hex khác,
//         text-align khác (chỉ khi khung rộng hơn chữ), khoảng cách tới text kế bên lệch > 2px (spacing).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';

const TH = { fs: 1, lh: 0.05, ls: 0.5, sp: 2 };   // sp: khoảng cách giữa các text (px)
const GLOBAL_MIN_SECTIONS = 3;
// Thuộc tính thường do token/biến toàn trang quyết định: lệch đồng loạt → hỏi "chủ định hay lỗi" một lần.
const TOKEN_PROPS = new Set(['color', 'font-family', 'letter-spacing']);

function die(m) { console.error(`compare-texts: ${m}`); process.exit(2); }

// ---- tham số ----
const a = process.argv.slice(2);
const opt = { demo: [], wireframe: false };
for (let i = 0; i < a.length; i++) {
  if (a[i] === '--figma') opt.figma = a[++i];
  else if (a[i] === '--demo') opt.demo.push(a[++i]);
  else if (a[i] === '--out') opt.out = a[++i];
  else if (a[i] === '--wireframe') opt.wireframe = true;
  else die(`tham số lạ: ${a[i]}`);
}
if (!opt.figma || !opt.demo.length) die('cần --figma <texts.json> và ít nhất một --demo <styles.json>');

const load = (p) => JSON.parse(readFileSync(resolve(p), 'utf8'));

// ---- chuẩn hoá ----
const norm = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();
const num = (v) => (v === null || v === undefined || v === '' ? null : parseFloat(String(v)));
const emOf = (lh) => (typeof lh === 'string' && /em/.test(lh) ? parseFloat(lh) : null);   // "1.2em (57.6px)" -> 1.2
const hexOf = (c) => (c ? String(c).split(' ')[0].toUpperCase() : null);
const alphaOf = (c) => { const m = String(c ?? '').match(/a([\d.]+)/); return m ? +m[1] : 1; };
const family = (f) => (f ? String(f).split(',')[0].replace(/["']/g, '').trim().toLowerCase() : null);
const r2 = (n) => Math.round(n * 100) / 100;
// Căn lề chuẩn hoá: Figma LEFT/CENTER/RIGHT/JUSTIFIED, CSS left/start/center/right/end/justify.
const alignOf = (v) => {
  const k = String(v ?? '').toLowerCase().replace('-webkit-', '');
  if (!k) return null;
  if (k === 'start' || k === 'left') return 'left';
  if (k === 'end' || k === 'right') return 'right';
  if (k === 'center') return 'center';
  if (k.startsWith('justif')) return 'justify';
  return null;
};

function dice(x, y) {                     // độ giống chuỗi (bigram), 0..1
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const bi = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const b = s.slice(i, i + 2); m.set(b, (m.get(b) || 0) + 1); } return m; };
  const A = bi(x), B = bi(y); let inter = 0;
  for (const [b, c] of A) inter += Math.min(c, B.get(b) || 0);
  return (2 * inter) / (x.length - 1 + y.length - 1);
}

// Chữ hiển thị thực tế (áp text-transform), để so hoa/thường.
function rendered(text, tt) {
  const t = String(text ?? '');
  const k = String(tt ?? '').toLowerCase();
  if (k === 'upper' || k === 'uppercase') return t.toUpperCase();
  if (k === 'lower' || k === 'lowercase') return t.toLowerCase();
  if (k === 'title' || k === 'capitalize') return t.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  return t;
}

// ---- nạp dữ liệu ----
const figma = load(opt.figma).filter((t) => t.text);
const demo = [];
for (const p of opt.demo) {
  const d = load(p);
  const items = Array.isArray(d) ? d : d.items || [];
  const section = d.section || basename(p).replace(/^styles-|\.json$/g, '');
  for (const it of items) if (it.text) demo.push({ ...it, _section: section });
}

// Thứ tự đọc: trên → dưới, trái → phải (để ghép các text trùng nội dung theo thứ tự).
const byPos = (r) => (r ? r[1] * 10000 + r[0] : 0);
figma.sort((x, y) => byPos(x.rect) - byPos(y.rect));
demo.sort((x, y) => byPos(x.rect) - byPos(y.rect));

// ---- ghép ----
const used = new Set();
const pairs = [], spelling = [], missing = [];

// Lượt 1: khớp đúng nội dung (không phân biệt hoa/thường), theo thứ tự xuất hiện.
const pending = [];
for (const f of figma) {
  const key = norm(f.text);
  const j = demo.findIndex((d, idx) => !used.has(idx) && norm(d.text) === key);
  if (j >= 0) { used.add(j); pairs.push([f, demo[j]]); } else pending.push(f);
}
// Lượt 2: gần giống (≥ 0.8) → coi là cùng phần tử, khác chữ = nghi lỗi chính tả / sai nội dung.
for (const f of pending) {
  const key = norm(f.text);
  let best = -1, score = 0;
  demo.forEach((d, idx) => { if (used.has(idx)) return; const s = dice(key, norm(d.text)); if (s > score) { score = s; best = idx; } });
  if (best >= 0 && score >= 0.8) {
    used.add(best);
    const d = demo[best];
    pairs.push([f, d]);
    spelling.push({ section: f.section, design: f.text, demo: d.text, similarity: r2(score), figma_rect: f.rect, demo_rect: d.rect, demo_sel: d.sel });
  } else {
    missing.push({ section: f.section, text: f.text, figma_rect: f.rect });
  }
}

// ---- so thuộc tính ----
const diffs = [], notes = [];
for (const [f, d] of pairs) {
  const where = { text: f.text, section: f.section, figma_rect: f.rect, demo_rect: d.rect, demo_sel: d.sel };
  const fs = num(f.fs), dfs = num(d.fs);
  if (fs !== null && dfs !== null) {
    const dv = Math.abs(fs - dfs);
    if (dv > TH.fs) diffs.push({ prop: 'font-size', design: `${fs}px`, demo: `${dfs}px`, ...where });
    else if (dv > 0) notes.push({ kind: 'font-size nhỏ', design: `${fs}px`, demo: `${dfs}px`, ...where });
  }
  const fw = num(f.fw), dfw = num(d.fw);
  if (fw !== null && dfw !== null && fw !== dfw) diffs.push({ prop: 'font-weight', design: String(fw), demo: String(dfw), ...where });

  if (f.lh === 'Auto') notes.push({ kind: 'line-height Auto', design: 'Auto', demo: d.lh, ...where });
  else {
    const fe = emOf(f.lh), de = emOf(d.lh);
    if (fe !== null && de !== null) {
      const dv = Math.abs(fe - de);
      if (dv > TH.lh) diffs.push({ prop: 'line-height', design: `${fe}em`, demo: `${de}em`, ...where });  // em giữ 3 số lẻ (vd. 1.286em)
      else if (dv > 0) notes.push({ kind: 'line-height nhỏ', design: `${fe}em`, demo: `${de}em`, ...where });
    }
  }

  const fc = hexOf(f.color), dc = hexOf(d.color);
  if (fc && dc) {
    if (fc !== dc) diffs.push({ prop: 'color', design: f.color, demo: d.color, ...where });
    else if (Math.abs(alphaOf(f.color) - alphaOf(d.color)) > 0.02) diffs.push({ prop: 'opacity', design: f.color, demo: d.color, ...where });
  }

  if (!opt.wireframe) {
    const ff = family(f.ff), dff = family(d.ff);
    if (ff && dff && ff !== dff) diffs.push({ prop: 'font-family', design: f.ff, demo: d.ff, ...where });
  }

  const fls = num(f.ls) ?? 0, dls = num(d.ls) ?? 0;
  if (Math.abs(fls - dls) > TH.ls) diffs.push({ prop: 'letter-spacing', design: `${r2(fls)}px`, demo: `${r2(dls)}px`, ...where });

  // Hoa/thường: so chữ hiển thị thực tế, chỉ khi nội dung giống nhau.
  const rf = rendered(f.text, f.tt), rd = rendered(d.text, d.tt);
  if (norm(rf) === norm(rd) && rf !== rd) {
    const caseOf = (s) => (s === s.toUpperCase() ? 'UPPERCASE' : s === s.toLowerCase() ? 'lowercase' : 'Mixed');
    if (caseOf(rf) !== caseOf(rd)) diffs.push({ prop: 'text-case', design: caseOf(rf), demo: caseOf(rd), ...where });
  }

  // Căn lề chữ: chỉ so khi cả hai bên có giá trị (khung rộng hơn chữ).
  const fta = alignOf(f.ta), dta = alignOf(d.ta);
  if (fta && dta && fta !== dta) diffs.push({ prop: 'text-align', design: fta, demo: dta, ...where });
}

// ---- khoảng cách (spacing) ----
// Với mỗi text đã ghép, tìm text gần nhất bên dưới (cùng cột) và bên phải (cùng hàng) trong cùng section theo Figma,
// rồi so khoảng trống giữa hai khung ở Figma và demo. Text bị lệch line-height / font-size thì chỉ ghi chú,
// vì khung chữ đổi chiều cao sẽ làm khoảng cách đổi theo.
const typoOff = new Set(diffs.filter((x) => ['line-height', 'font-size'].includes(x.prop)).map((x) => x.demo_sel + '|' + x.text));
const box = (r) => (Array.isArray(r) && r.length === 4 ? { x: r[0], y: r[1], w: r[2], h: r[3] } : null);
const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0;
const spaced = pairs.map(([f, d]) => ({ f, d, fb: box(f.rect), db: box(d.rect) })).filter((p) => p.fb && p.db);
for (const a of spaced) {
  const same = spaced.filter((b) => b !== a && b.f.section === a.f.section);
  const below = same.filter((b) => b.fb.y >= a.fb.y + a.fb.h - 1 && overlap(a.fb.x, a.fb.x + a.fb.w, b.fb.x, b.fb.x + b.fb.w))
    .sort((p, q) => p.fb.y - q.fb.y)[0];
  const right = same.filter((b) => b.fb.x >= a.fb.x + a.fb.w - 1 && overlap(a.fb.y, a.fb.y + a.fb.h, b.fb.y, b.fb.y + b.fb.h))
    .sort((p, q) => p.fb.x - q.fb.x)[0];
  for (const [b, dir] of [[below, 'dọc'], [right, 'ngang']]) {
    if (!b) continue;
    const gf = dir === 'dọc' ? b.fb.y - (a.fb.y + a.fb.h) : b.fb.x - (a.fb.x + a.fb.w);
    const gd = dir === 'dọc' ? b.db.y - (a.db.y + a.db.h) : b.db.x - (a.db.x + a.db.w);
    if (gd < -1) continue;                         // demo đổi bố cục (không còn dưới / bên phải) → để kiểm bằng mắt
    const dv = Math.abs(gf - gd);
    if (dv <= 0.5) continue;
    const item = {
      prop: `spacing ${dir}`, design: `${Math.round(gf)}px`, demo: `${Math.round(gd)}px`,
      text: `${a.f.text} → ${b.f.text}`, section: a.f.section,
      figma_rect: [a.f.rect, b.f.rect], demo_rect: [a.d.rect, b.d.rect], demo_sel: a.d.sel,
    };
    const typo = typoOff.has(a.d.sel + '|' + a.f.text) || typoOff.has(b.d.sel + '|' + b.f.text);
    if (dv > TH.sp && !typo) diffs.push(item);
    else notes.push({ kind: typo ? 'spacing (có lệch line-height / font-size)' : 'spacing nhỏ', ...item });
  }
}

// ---- gộp ----
// Gộp theo (thuộc tính, giá trị design, giá trị demo): "line-height 1.286em → 1.4em" ở 5 section = 1 nhóm.
const gmap = new Map();
for (const x of diffs) {
  const k = `${x.prop}|${x.design}|${x.demo}`;
  if (!gmap.has(k)) gmap.set(k, { kind: 'style', prop: x.prop, design: x.design, demo: x.demo, count: 0, sections: new Set(), examples: [] });
  const g = gmap.get(k);
  g.count++; g.sections.add(x.section);
  if (g.examples.length < 4) g.examples.push({ text: x.text, section: x.section, figma_rect: x.figma_rect, demo_rect: x.demo_rect, demo_sel: x.demo_sel });
}
const groups = [...gmap.values()].map((g) => ({
  ...g,
  sections: [...g.sections],
  global: TOKEN_PROPS.has(g.prop) && g.sections.size >= GLOBAL_MIN_SECTIONS,
})).sort((x, y) => y.count - x.count);

const result = {
  summary: {
    figma_texts: figma.length, demo_texts: demo.length, matched: pairs.length,
    groups: groups.length, global_groups: groups.filter((g) => g.global).length,
    spelling: spelling.length, missing: missing.length, notes: notes.length,
  },
  groups, spelling, missing, notes,
};

if (opt.out) {
  mkdirSync(dirname(resolve(opt.out)), { recursive: true });
  writeFileSync(resolve(opt.out), JSON.stringify(result, null, 1));
  console.log(JSON.stringify({ out: resolve(opt.out), ...result.summary }));
} else {
  console.log(JSON.stringify(result, null, 1));
}
