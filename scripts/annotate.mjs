#!/usr/bin/env node
// Ghép ảnh Figma (design) và demo cạnh nhau, khoanh vùng lỗi, ghi 3 dòng kết luận dưới ảnh.
// Không cần thư viện: dựng HTML rồi chụp bằng Chrome headless.
//
// Dùng:  node scripts/annotate.mjs <spec.json>
//
// spec.json:
// {
//   "out": ".ui-ux-tester/<TASK>/bugs/01-hero-title.png",
//   "title": "Hero — tiêu đề",                       // tuỳ chọn
//   "design": {
//     "image": ".ui-ux-tester/<TASK>/shots/figma-hero.png",
//     "scale": "auto", "refWidth": 1440,              // hoặc số: pixel ảnh / đơn vị toạ độ (retina = 2)
//     "crop": [0, 0, 1440, 700],                      // tuỳ chọn, theo đơn vị toạ độ
//     "boxes": [{ "rect": [120, 200, 600, 80], "label": "48px / 1.2em" }]
//   },
//   "demo": { ...như design... },
//   "lines": { "design": "...", "demo": "...", "conclusion": "..." }
// }
// Toạ độ rect/crop: đơn vị CSS px của frame Figma hoặc trang demo (trước khi nhân scale).

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve, extname, join } from 'node:path';
import { tmpdir } from 'node:os';

const GREEN = '#16a34a';
const RED = '#dc2626';
const COL_MAX = 900;      // độ rộng tối đa mỗi cột khi hiển thị
const PAD = 24;
const GAP = 32;
const HEAD_H = 56;
const LINE_FONT = 30;
const LINE_H = 44;

function die(msg) { console.error(`annotate: ${msg}`); process.exit(1); }

function imageSize(buf) {
  // PNG
  if (buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), mime: 'image/png' };
  // JPEG: tìm SOF0..SOF15 (trừ C4, C8, CC)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7), mime: 'image/jpeg' };
      }
      i += 2 + len;
    }
  }
  die('chỉ hỗ trợ PNG hoặc JPEG');
}

const esc = (s = '') => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function prepareSide(side, name, baseDir) {
  if (!side?.image) die(`thiếu ${name}.image`);
  const path = resolve(baseDir, side.image);
  if (!existsSync(path)) die(`không thấy ảnh ${path}`);
  const buf = readFileSync(path);
  const { w, h, mime } = imageSize(buf);
  // pixel ảnh trên mỗi đơn vị toạ độ. "auto" + refWidth: k = độ rộng ảnh / refWidth
  // (vd. refWidth = innerWidth của trang demo, hoặc độ rộng frame Figma).
  let k = side.scale ?? 1;
  if (k === 'auto') {
    if (!side.refWidth) die(`${name}.scale = "auto" cần ${name}.refWidth`);
    k = w / side.refWidth;
  }
  const [cx, cy, cw, ch] = side.crop ? side.crop.map(v => v * k) : [0, 0, w, h];
  const cropW = Math.min(cw, w - cx), cropH = Math.min(ch, h - cy);
  if (cropW <= 0 || cropH <= 0) die(`${name}.crop nằm ngoài ảnh (${w}x${h})`);
  return { name, src: `data:${mime};base64,${buf.toString('base64')}`, w, h, k, cx, cy, cropW, cropH, boxes: side.boxes ?? [] };
}

function sideHtml(s, dispW, color, heading) {
  const f = dispW / s.cropW;                          // pixel ảnh -> pixel hiển thị
  const dispH = Math.round(s.cropH * f);
  const boxes = s.boxes.map(b => {
    const [x, y, bw, bh] = b.rect.map(v => v * s.k);
    const left = (x - s.cx) * f, top = (y - s.cy) * f;
    const label = b.label ? `<div class="tag" style="background:${color};${top < 40 ? 'top:100%;margin-top:6px' : 'bottom:100%;margin-bottom:6px'}">${esc(b.label)}</div>` : '';
    return `<div class="box" style="left:${left}px;top:${top}px;width:${bw * f}px;height:${bh * f}px;border-color:${color}">${label}</div>`;
  }).join('');
  return {
    dispH,
    html: `<div class="col" style="width:${dispW}px">
      <div class="head" style="color:${color}">${heading}</div>
      <div class="frame" style="width:${dispW}px;height:${dispH}px;border-color:${color}">
        <img src="${s.src}" style="width:${s.w * f}px;left:${-s.cx * f}px;top:${-s.cy * f}px">
        ${boxes}
      </div></div>`,
  };
}

function estimateLines(text, width) {
  const charsPerLine = Math.max(10, Math.floor(width / (LINE_FONT * 0.56)));
  return Math.max(1, Math.ceil((text?.length ?? 0) / charsPerLine));
}

function findChrome() {
  const cands = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].filter(Boolean);
  const hit = cands.find(p => existsSync(p));
  if (!hit) die('không tìm thấy Chrome. Đặt biến CHROME_PATH tới file chạy Chrome/Chromium.');
  return hit;
}

// ---- main ----
const specPath = process.argv[2];
if (!specPath) die('dùng: node scripts/annotate.mjs <spec.json>');
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const baseDir = process.cwd();
if (!spec.out) die('thiếu "out"');
if (extname(spec.out).toLowerCase() !== '.png') die('"out" phải là .png');

const d = prepareSide(spec.design, 'design', baseDir);
const m = prepareSide(spec.demo, 'demo', baseDir);
// Độ rộng cột theo đơn vị toạ độ (CSS px) của vùng cắt rộng hơn, kẹp trong [320, COL_MAX].
const colW = Math.round(Math.max(320, Math.min(COL_MAX, Math.max(d.cropW / d.k, m.cropW / m.k))));
const D = sideHtml(d, colW, GREEN, 'DESIGN (Figma)');
const M = sideHtml(m, colW, RED, 'DEMO');

const totalW = PAD * 2 + colW * 2 + GAP;
const lines = spec.lines ?? {};
const textW = totalW - PAD * 2;
const nLines = estimateLines(`DESIGN: ${lines.design}`, textW) + estimateLines(`DEMO: ${lines.demo}`, textW) + estimateLines(`=> ${lines.conclusion}`, textW);
const titleH = spec.title ? 52 : 0;
const totalH = PAD + titleH + HEAD_H + Math.max(D.dispH, M.dispH) + 28 + nLines * LINE_H + 16 + PAD;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:${totalW}px;height:${totalH}px;background:#fff;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding:${PAD}px;overflow:hidden}
.title{font-size:34px;font-weight:700;color:#111;height:${titleH}px}
.row{display:flex;gap:${GAP}px;align-items:flex-start}
.head{font-size:28px;font-weight:800;height:${HEAD_H}px;line-height:${HEAD_H - 10}px}
.frame{position:relative;overflow:hidden;border:3px solid;background:#f8f8f8}
.frame img{position:absolute;max-width:none}
.box{position:absolute;border:5px solid;border-radius:4px;box-shadow:0 0 0 2px #fff}
.tag{position:absolute;left:-5px;color:#fff;font-size:24px;font-weight:700;padding:4px 10px;border-radius:4px;white-space:nowrap}
.lines{margin-top:28px;font-size:${LINE_FONT}px;line-height:${LINE_H}px;font-weight:600}
.lines div{word-break:break-word}
</style></head><body>
${spec.title ? `<div class="title">${esc(spec.title)}</div>` : ''}
<div class="row">${D.html}${M.html}</div>
<div class="lines">
  <div style="color:${GREEN}">DESIGN: ${esc(lines.design)}</div>
  <div style="color:${RED}">DEMO: ${esc(lines.demo)}</div>
  <div style="color:#111;font-weight:800">=&gt; ${esc(lines.conclusion)}</div>
</div></body></html>`;

const tmp = join(tmpdir(), `uxt-annotate-${process.pid}.html`);
writeFileSync(tmp, html);
const out = resolve(baseDir, spec.out);
mkdirSync(dirname(out), { recursive: true });
try {
  execFileSync(findChrome(), [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${totalW},${totalH}`, `--screenshot=${out}`, `file://${tmp}`,
  ], { stdio: 'pipe' });
} finally {
  rmSync(tmp, { force: true });
}
if (!existsSync(out)) die('Chrome không tạo được ảnh');
console.log(JSON.stringify({ out, width: totalW, height: totalH }));
