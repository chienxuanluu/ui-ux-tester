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
//   texts.json   [{ section, name, text, fs, fw, lh, color, ff, ls, tt, ta, rect }]   (line-height theo em; ta = căn lề, bỏ khi auto-width)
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
if (!opt.refresh) {
  const dirs = frameDirs();
  if (dirs.every(d => d && existsSync(join(d, 'frame.json')))) {
    out({ ok: true, cached: true, frames: dirs.map(d => summary(d)) });
  }
}

const token = process.env.FIGMA_TOKEN || process.env.FIGMA_ACCESS_TOKEN;
if (!token) fail(3, 'không có FIGMA_TOKEN — dùng Figma MCP thay thế');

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
    acc.push({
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
      rect: relRect(node, origin),
    });
  }
  for (const c of node.children || []) collectTexts(c, section, origin, acc);
}

function summary(dir) {
  const f = JSON.parse(readFileSync(join(dir, 'frame.json'), 'utf8'));
  return { dir, id: f.id, name: f.name, width: f.width, height: f.height,
    sections: f.sections.map(s => ({ name: s.name, slug: s.slug, image: s.image })), texts: f.texts_count };
}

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

  // Section = con trực tiếp hiển thị của frame; frame không có con dạng khung → cả frame là một section.
  let children = (doc.children || []).filter(c => c.visible !== false && SECTION_TYPES.has(c.type) && c.absoluteBoundingBox);
  if (!children.length) children = [doc];
  const used = new Set();
  const sections = children.map(c => {
    let s = slug(c.name);
    while (used.has(s)) s += '-2';
    used.add(s);
    return { id: c.id, name: c.name, slug: s, rect: relRect(c, origin), node: c };
  });

  const texts = [];
  for (const s of sections) collectTexts(s.node, s.slug, origin, texts);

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
  writeFileSync(join(dir, 'texts.json'), JSON.stringify(texts, null, 1));
  index[id] = dir.slice(baseOut.length + 1);
  results.push(summary(dir));
}

writeFileSync(indexPath, JSON.stringify(index, null, 1));
out({ ok: results.every(r => !r.error), cached: false, frames: results });
