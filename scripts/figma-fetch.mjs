#!/usr/bin/env node
// Lấy dữ liệu Figma của một hoặc nhiều frame bằng REST API, gọi gộp, lưu cache.
// Mỗi frame chỉ tốn 1 request nodes + 1 request images (chia lô nếu > 50 node) + tải ảnh.
// Không tính vào hạn mức Figma MCP.
//
// Dùng:
//   FIGMA_TOKEN=... node scripts/figma-fetch.mjs --file <fileKey> --node <nodeId> [--node <nodeId>...]
//                   [--out .ui-ux-tester/<TASK>/figma] [--scale 1] [--refresh]
//
// Token: biến môi trường FIGMA_TOKEN (hoặc FIGMA_ACCESS_TOKEN). Script không ghi token ra file.
//
// Kết quả (mỗi frame một thư mục <out>/<frame-slug>/):
//   frame.json   { id, name, width, height, sections: [{ id, name, slug, rect, image }] }
//   texts.json   [{ id, section, name, text, fs, fw, lh, color, ff, ls, tt, ta, ln, cut, rect }]
//                (line-height theo em; ta = căn lề, bỏ khi auto-width; ln = số dòng; cut = design cho phép cắt chữ)
//   gaps.json    [{ section, dir, gap, a, b, aName, bName, aRect, bRect }]   khoảng cách giữa các phần tử kề nhau
//                (a / b = id text đầu tiên trong mỗi phần tử; null = phần tử không có text)
//   icons.json   [{ id, section, name, color, anchor, rect }]   (anchor = id text gần nhất cùng khung, để tìm lại trên demo)
//   img/<slug>.png   ảnh từng section (và _frame.png nếu Figma render được)
//   raw.json     JSON gốc của node (chỉ đọc khi thật cần)
// stdout: JSON tóm tắt.
//
// Mã thoát: 0 ok · 2 sai tham số · 3 không có token · 4 bị rate limit · 5 lỗi quyền/không thấy file · 1 lỗi khác

import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const API = process.env.FIGMA_API_BASE || 'https://api.figma.com/v1';   // ghi đè chỉ để test
const IMG_BATCH = 50;
const MAX_WAIT_S = 60;

function out(obj, code = 0) { console.log(JSON.stringify(obj)); process.exit(code); }
function fail(code, error, extra = {}) { out({ ok: false, error, ...extra }, code); }

// ---- tham số ----
const args = process.argv.slice(2);
const opt = { nodes: [], out: '.ui-ux-tester/figma', scale: 1, refresh: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--file') opt.file = args[++i];
  else if (a === '--node') opt.nodes.push(args[++i].replace('-', ':'));
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--scale') opt.scale = Number(args[++i]);
  else if (a === '--refresh') opt.refresh = true;
  else fail(2, `tham số lạ: ${a}`);
}
if (!opt.file || !opt.nodes.length) fail(2, 'cần --file <fileKey> và ít nhất một --node <nodeId>');
const badNode = opt.nodes.find(n => !/^I?\d+:\d+(;\d+:\d+)*$/.test(n));
if (badNode) fail(2, `nodeId không hợp lệ: ${badNode}`);

const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'node';
const r2 = (n) => Math.round(n * 100) / 100;
const hex = (c, opacity = 1) => {
  const h = '#' + [c.r, c.g, c.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const a = (c.a ?? 1) * opacity;
  return a < 1 ? `${h} a${a.toFixed(2)}` : h;
};

// ---- cache ----
const baseOut = resolve(opt.out);
const frameDirs = () => opt.nodes.map(id => {
  const idx = join(baseOut, 'index.json');
  if (!existsSync(idx)) return null;
  const map = JSON.parse(readFileSync(idx, 'utf8'));
  return map[id] ? join(baseOut, map[id]) : null;
});

// ---- HTTP có xử lý 429 ----
async function api(path, attempt = 0) {
  const res = await fetch(`${API}${path}`, { headers: { 'X-Figma-Token': token } });
  if (res.status === 429) {
    const wait = Number(res.headers.get('retry-after') || 30);
    if (wait <= MAX_WAIT_S && attempt < 3) {
      await new Promise(r => setTimeout(r, wait * 1000));
      return api(path, attempt + 1);
    }
    fail(4, 'Figma REST API bị rate limit', { retry_after_s: wait });
  }
  if (res.status === 403 || res.status === 404) {
    fail(5, `Figma trả ${res.status}: token không có quyền đọc file hoặc sai fileKey/nodeId`);
  }
  if (!res.ok) fail(1, `Figma trả ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function download(url, path) {
  const res = await fetch(url);
  if (!res.ok) return false;
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  return true;
}

// ---- trích dữ liệu ----
const SECTION_TYPES = new Set(['FRAME', 'GROUP', 'INSTANCE', 'COMPONENT', 'COMPONENT_SET', 'SECTION']);

function relRect(node, origin) {
  const b = node.absoluteBoundingBox;
  if (!b) return null;
  return [r2(b.x - origin.x), r2(b.y - origin.y), r2(b.width), r2(b.height)];
}

function lineHeight(st) {
  if (!st || !st.fontSize) return null;
  if (st.lineHeightUnit === 'INTRINSIC_%' || st.lineHeightPx == null) return 'Auto';
  return `${Math.round(st.lineHeightPx / st.fontSize * 1000) / 1000}em (${r2(st.lineHeightPx)}px)`;
}

function textColor(node) {
  const f = (node.fills || []).find(x => x.visible !== false && x.type === 'SOLID');
  return f ? hex(f.color, f.opacity ?? 1) : null;
}

function collectTexts(node, section, origin, acc) {
  if (node.visible === false) return;
  if (node.type === 'TEXT') {
    const st = node.style || {};
    const lhPx = st.lineHeightPx || (st.fontSize ? st.fontSize * 1.2 : null);
    const h = node.absoluteBoundingBox?.height;
    acc.push({
      id: node.id,
      section,
      name: node.name,
      text: (node.characters || '').replace(/\s+/g, ' ').trim().slice(0, 50),
      fs: st.fontSize ?? null,
      fw: st.fontWeight ?? null,
      lh: lineHeight(st),
      color: textColor(node),
      ff: st.fontFamily ?? null,
      ls: st.letterSpacing ? r2(st.letterSpacing) : undefined,
      tt: st.textCase && st.textCase !== 'ORIGINAL' ? st.textCase : undefined,
      // Căn lề chỉ có nghĩa khi khung text rộng hơn chữ (không phải auto-width).
      ta: st.textAutoResize === 'WIDTH_AND_HEIGHT' ? undefined : (st.textAlignHorizontal || 'LEFT').toLowerCase(),
      mixed: node.styleOverrideTable && Object.keys(node.styleOverrideTable).length ? true : undefined,
      ln: lhPx && h ? Math.max(1, Math.round(h / lhPx)) : undefined,          // số dòng theo design
      cut: st.textTruncation === 'ENDING' || st.maxLines ? true : undefined,   // design cho phép cắt chữ (…)
      rect: relRect(node, origin),
    });
  }
  for (const c of node.children || []) collectTexts(c, section, origin, acc);
}

// ---- spacing giữa các phần tử ----
// Với mỗi khung (FRAME / GROUP / INSTANCE / COMPONENT / SECTION) có ≥ 2 con hiển thị: mỗi con được nối với con
// gần nhất bên dưới (cùng cột) và bên phải (cùng hàng). Mỗi con đại diện bằng text đầu tiên bên trong (id),
// để tìm lại đúng phần tử đó trên demo. Con không có text (ảnh, icon) → a/b = null, chỉ kiểm bằng mắt.
const CONTAINER = new Set(['FRAME', 'GROUP', 'INSTANCE', 'COMPONENT', 'COMPONENT_SET', 'SECTION']);
const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0;

function firstText(node) {
  if (node.visible === false) return null;
  if (node.type === 'TEXT' && (node.characters || '').trim()) return node;
  const kids = (node.children || []).filter(c => c.visible !== false && c.absoluteBoundingBox)
    .sort((a, b) => a.absoluteBoundingBox.y - b.absoluteBoundingBox.y || a.absoluteBoundingBox.x - b.absoluteBoundingBox.x);
  for (const c of kids) { const t = firstText(c); if (t) return t; }
  return null;
}

function collectGaps(node, section, origin, acc) {
  if (node.visible === false) return;
  const kids = (node.children || []).filter(c => c.visible !== false && c.absoluteBoundingBox && c.absoluteBoundingBox.width > 0);
  if (CONTAINER.has(node.type) && kids.length >= 2) {
    const box = (c) => c.absoluteBoundingBox;
    for (const a of kids) {
      const A = box(a);
      const below = kids.filter(b => b !== a && box(b).y >= A.y + A.height - 1 && ov(A.x, A.x + A.width, box(b).x, box(b).x + box(b).width))
        .sort((p, q) => box(p).y - box(q).y)[0];
      const right = kids.filter(b => b !== a && box(b).x >= A.x + A.width - 1 && ov(A.y, A.y + A.height, box(b).y, box(b).y + box(b).height))
        .sort((p, q) => box(p).x - box(q).x)[0];
      for (const [b, dir] of [[below, 'dọc'], [right, 'ngang']]) {
        if (!b) continue;
        const B = box(b);
        const gap = dir === 'dọc' ? B.y - (A.y + A.height) : B.x - (A.x + A.width);
        const ta = firstText(a), tb = firstText(b);
        acc.push({
          section, dir, gap: r2(gap),
          a: ta?.id ?? null, b: tb?.id ?? null,
          aName: a.name, bName: b.name,
          aRect: relRect(a, origin), bRect: relRect(b, origin),
        });
      }
    }
  }
  for (const c of kids) collectGaps(c, section, origin, acc);
}

// ---- icon ----
// Icon = vector / khung nhỏ (8–64px) không chứa text, tên có dạng icon hoặc chỉ gồm vector. Không đi sâu vào icon đã lấy.
const ICON_NAME = /icon|^ic[-_ ]|arrow|chevron|caret|close|search|cart|bag|heart|star|user|account|menu|plus|minus|check|play|social|facebook|instagram|tiktok|youtube|twitter|pinterest/i;
const VECTORISH = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'LINE', 'ELLIPSE', 'REGULAR_POLYGON']);
const onlyVectors = (n) => VECTORISH.has(n.type) || ((n.children || []).length > 0 && n.children.every(onlyVectors));
function paintColor(n) {
  for (const key of ['fills', 'strokes']) {
    const f = (n[key] || []).find(x => x.visible !== false && x.type === 'SOLID');
    if (f) return hex(f.color, f.opacity ?? 1);
  }
  for (const c of n.children || []) { const col = paintColor(c); if (col) return col; }
  return null;
}
// Neo = text gần icon nhất trong khung tổ tiên gần nhất có chứa text (vd. cùng card), để tìm lại icon trên demo.
function anchorOf(node, ancestors) {
  const b = node.absoluteBoundingBox, cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const texts = [];
    collectTexts(ancestors[i], '', { x: 0, y: 0 }, texts);
    if (!texts.length) continue;
    let best = null, bd = Infinity;
    for (const t of texts) {
      if (!t.rect) continue;
      const d = Math.hypot(t.rect[0] + t.rect[2] / 2 - cx, t.rect[1] + t.rect[3] / 2 - cy);
      if (d < bd) { bd = d; best = t.id; }
    }
    if (best) return best;
  }
  return null;
}
function collectIcons(node, section, origin, acc, ancestors = []) {
  if (node.visible === false || !node.absoluteBoundingBox) return;
  const { width: w, height: h } = node.absoluteBoundingBox;
  const small = w >= 8 && h >= 8 && w <= 64 && h <= 64;
  if (small && node.type !== 'TEXT' && !firstText(node) && (ICON_NAME.test(node.name) || onlyVectors(node))) {
    acc.push({ id: node.id, section, name: node.name, color: paintColor(node), anchor: anchorOf(node, ancestors), rect: relRect(node, origin) });
    return;
  }
  for (const c of node.children || []) collectIcons(c, section, origin, acc, [...ancestors, node]);
}

// Sinh texts / gaps / icons từ cây node (dùng cho cả lần lấy mới và nâng cấp cache cũ từ raw.json).
function derive(sections, origin, dir) {
  const texts = [], gaps = [], icons = [];
  for (const s of sections) {
    collectTexts(s.node, s.slug, origin, texts);
    collectGaps(s.node, s.slug, origin, gaps);
    collectIcons(s.node, s.slug, origin, icons);
  }
  writeFileSync(join(dir, 'texts.json'), JSON.stringify(texts, null, 1));
  writeFileSync(join(dir, 'gaps.json'), JSON.stringify(gaps, null, 1));
  writeFileSync(join(dir, 'icons.json'), JSON.stringify(icons, null, 1));
  return texts;
}

function sectionsOf(doc, origin) {
  // Section = con trực tiếp hiển thị của frame; frame không có con dạng khung → cả frame là một section.
  let children = (doc.children || []).filter(c => c.visible !== false && SECTION_TYPES.has(c.type) && c.absoluteBoundingBox);
  if (!children.length) children = [doc];
  const used = new Set();
  return children.map(c => {
    let s = slug(c.name);
    while (used.has(s)) s += '-2';
    used.add(s);
    return { id: c.id, name: c.name, slug: s, rect: relRect(c, origin), node: c };
  });
}

function summary(dir) {
  const f = JSON.parse(readFileSync(join(dir, 'frame.json'), 'utf8'));
  return { dir, id: f.id, name: f.name, width: f.width, height: f.height,
    sections: f.sections.map(s => ({ name: s.name, slug: s.slug, image: s.image })), texts: f.texts_count };
}

// ---- cache ----
if (!opt.refresh) {
  const dirs = frameDirs();
  if (dirs.every(d => d && existsSync(join(d, 'frame.json')))) {
    // Cache cũ (trước bản có gaps / icons): sinh lại từ raw.json, không gọi API.
    for (const d of dirs) {
      if (existsSync(join(d, 'gaps.json')) || !existsSync(join(d, 'raw.json'))) continue;
      const doc = JSON.parse(readFileSync(join(d, 'raw.json'), 'utf8')).document;
      const origin = doc.absoluteBoundingBox || { x: 0, y: 0, width: 0, height: 0 };
      derive(sectionsOf(doc, origin), origin, d);
    }
    out({ ok: true, cached: true, frames: dirs.map(d => summary(d)) });
  }
}

const token = process.env.FIGMA_TOKEN || process.env.FIGMA_ACCESS_TOKEN;
if (!token) fail(3, 'không có FIGMA_TOKEN — dùng Figma MCP thay thế');

// ---- main ----
const ids = opt.nodes.join(',');
const data = await api(`/files/${opt.file}/nodes?ids=${encodeURIComponent(ids)}`);
mkdirSync(baseOut, { recursive: true });
const indexPath = join(baseOut, 'index.json');
const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : {};
const results = [];

for (const id of opt.nodes) {
  const doc = data.nodes?.[id]?.document;
  if (!doc) { results.push({ id, error: 'không thấy node trong file' }); continue; }
  const origin = doc.absoluteBoundingBox || { x: 0, y: 0, width: 0, height: 0 };
  const dir = join(baseOut, slug(doc.name) + '-' + id.replace(':', '-'));
  mkdirSync(join(dir, 'img'), { recursive: true });
  writeFileSync(join(dir, 'raw.json'), JSON.stringify(data.nodes[id]));

  const sections = sectionsOf(doc, origin);
  const texts = derive(sections, origin, dir);

  // Ảnh: frame + các section, chia lô.
  const want = [{ id: doc.id, file: '_frame.png' }, ...sections.filter(s => s.id !== doc.id).map(s => ({ id: s.id, file: `${s.slug}.png` }))];
  const urls = {};
  for (let i = 0; i < want.length; i += IMG_BATCH) {
    const batch = want.slice(i, i + IMG_BATCH).map(w => w.id).join(',');
    const r = await api(`/images/${opt.file}?ids=${encodeURIComponent(batch)}&format=png&scale=${opt.scale}`);
    Object.assign(urls, r.images || {});
  }
  const missing = [];
  await Promise.all(want.map(async w => {
    const ok = urls[w.id] && await download(urls[w.id], join(dir, 'img', w.file));
    if (!ok) missing.push(w.file);
  }));

  const frame = {
    id: doc.id, name: doc.name, width: r2(origin.width), height: r2(origin.height), scale: opt.scale,
    fetched_at: new Date().toISOString(), texts_count: texts.length,
    sections: sections.map(({ node, ...s }) => ({ ...s, image: missing.includes(`${s.slug}.png`) ? null : `img/${s.id === doc.id ? '_frame' : s.slug}.png` })),
    missing_images: missing,
  };
  writeFileSync(join(dir, 'frame.json'), JSON.stringify(frame, null, 1));
  index[id] = dir.slice(baseOut.length + 1);
  results.push(summary(dir));
}

writeFileSync(indexPath, JSON.stringify(index, null, 1));
out({ ok: results.every(r => !r.error), cached: false, frames: results });
