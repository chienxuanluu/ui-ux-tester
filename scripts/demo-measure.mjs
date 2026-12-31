#!/usr/bin/env node
// Đo trang demo bằng Chrome riêng (không cần extension hay trình duyệt của nền tảng).
// Dùng trên Antigravity, nơi trình duyệt sẵn có không chạy được JS tuỳ ý. Không cần thư viện:
// điều khiển Chrome qua --remote-debugging-pipe, không mở cổng mạng.
//
// Dùng:
//   node scripts/demo-measure.mjs outline --url U --width FW --out RUN
//        → RUN/outline-<FW>.json: section ứng viên { selector, matches, tag, heading, rect }
//   node scripts/demo-measure.mjs collect --url U --width FW --sections sections.json --out RUN
//        sections.json: [{ "slug": "<slug section Figma>", "selector": "<selector trên demo>" }]
//        → RUN/styles-<FW>-<slug>.json (định dạng của collect-styles.js, dùng cho compare-texts.mjs)
//        → RUN/shots/demo-<FW>.png: cả trang, 1px ảnh = 1px trang (annotate: refWidth = FW)
//          Trang cao hơn 16000px → RUN/shots/demo-<FW>-<slug>.png, góc ảnh ở styles.shot.origin.
//   node scripts/demo-measure.mjs shot --url U --width FW [--click S] [--hover S] --out file.png
//        → ảnh viewport sau khi bấm / rê chuột
//   node scripts/demo-measure.mjs login --url U [--timeout 600]
//        → mở Chrome có giao diện để USER tự nhập mật khẩu; tự đóng khi vào được trang
//
// Mã thoát: 0 xong · 1 lỗi khác · 2 sai tham số · 3 không có Chrome · 4 trang cần đăng nhập / mật khẩu
//           5 không thấy selector (section khác vẫn được đo) · 6 trang lỗi (HTTP >= 400, không tải được)
// Biến: CHROME_PATH; UXT_CHROME_PROFILE (mặc định ~/.ui-ux-tester/chrome-profile, có cookie đăng nhập).

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { findChrome, NO_CHROME } from './lib/chrome.mjs';

const VIEW_H = 900;
const MAX_SHOT_H = 16000;
const LIMIT = 200;             // số text tối đa mỗi section
const CMD_TIMEOUT = 30000;
const LOGIN_COOKIE_DAYS = 7;   // cookie phiên được giữ lại bao lâu sau khi user đăng nhập
const COLLECTOR = join(dirname(fileURLToPath(import.meta.url)), '../skills/uxt-execute/references/collect-styles.js');
const PROFILE = process.env.UXT_CHROME_PROFILE || join(homedir(), '.ui-ux-tester/chrome-profile');

class Fail extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- tham số ----
const OPTS = {
  outline: { need: ['url', 'width', 'out'], may: [] },
  collect: { need: ['url', 'width', 'sections', 'out'], may: [] },
  shot: { need: ['url', 'width', 'out'], may: ['click', 'hover'] },
  login: { need: ['url'], may: ['timeout'] },
};

function parseArgs([cmd, ...rest]) {
  const def = OPTS[cmd];
  if (!def) throw new Fail(2, `lệnh phải là: ${Object.keys(OPTS).join(' | ')}`);
  const o = { cmd };
  for (let i = 0; i < rest.length; i += 2) {
    const k = rest[i].replace(/^--/, '');
    if (!rest[i].startsWith('--') || ![...def.need, ...def.may].includes(k)) throw new Fail(2, `tham số lạ: ${rest[i]}`);
    if (rest[i + 1] === undefined) throw new Fail(2, `--${k} thiếu giá trị`);
    o[k] = rest[i + 1];
  }
  const miss = def.need.filter((k) => !o[k]);
  if (miss.length) throw new Fail(2, `${cmd} thiếu: ${miss.map((k) => `--${k}`).join(', ')}`);
  if (!/^https?:\/\//i.test(o.url)) throw new Fail(2, '--url phải là http(s)');
  for (const k of ['width', 'timeout']) {
    if (o[k] === undefined) continue;
    o[k] = Number(o[k]);
    if (!Number.isInteger(o[k]) || o[k] <= 0) throw new Fail(2, `--${k} phải là số nguyên dương`);
  }
  return o;
}

function loadSections(path) {
  let list;
  try { list = JSON.parse(readFileSync(resolve(path), 'utf8')); } catch (e) { throw new Fail(2, `không đọc được ${path}: ${e.message}`); }
  if (!Array.isArray(list) || !list.length) throw new Fail(2, 'sections phải là mảng [{ slug, selector }]');
  const seen = new Set();
  for (const s of list) {
    if (typeof s?.selector !== 'string' || !s.selector) throw new Fail(2, `section thiếu selector: ${JSON.stringify(s)}`);
    if (typeof s.slug !== 'string' || !/^[\p{L}\p{N}_-][\p{L}\p{N}._-]*$/u.test(s.slug)) throw new Fail(2, `slug không hợp lệ: ${s.slug}`);
    if (seen.has(s.slug)) throw new Fail(2, `slug trùng: ${s.slug}`);
    seen.add(s.slug);
  }
  return list;
}

// ---- Chrome qua CDP pipe ----
class Browser {
  static async launch({ headless, width }) {
    const bin = findChrome();
    if (!bin) throw new Fail(3, NO_CHROME);
    mkdirSync(PROFILE, { recursive: true, mode: 0o700 });
    const b = new Browser();
    b.proc = spawn(bin, [
      ...(headless ? ['--headless=new', '--hide-scrollbars'] : []),
      '--remote-debugging-pipe', `--user-data-dir=${PROFILE}`, `--window-size=${width},${VIEW_H}`,
      '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-search-engine-choice-screen',
      '--password-store=basic', '--use-mock-keychain', 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
    b.id = 0; b.pending = new Map(); b.handlers = []; b.closed = false;
    const onGone = () => {
      b.closed = true;
      for (const p of b.pending.values()) p.reject(new Fail(1, `Chrome đã đóng. Có thể một cửa sổ khác đang dùng profile ${PROFILE}: đóng nó rồi chạy lại.`));
      b.pending.clear();
    };
    b.exited = new Promise((r) => { for (const ev of ['exit', 'error']) b.proc.once(ev, () => { onGone(); r(); }); });
    b.proc.stdio[3].on('error', () => {});
    let chunks = [];
    b.proc.stdio[4].on('data', (d) => {
      let i;
      while ((i = d.indexOf(0)) >= 0) {
        chunks.push(d.subarray(0, i));
        b.receive(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        chunks = []; d = d.subarray(i + 1);
      }
      if (d.length) chunks.push(d);
    });
    process.once('exit', () => b.proc.kill('SIGKILL'));
    return b;
  }

  receive(m) {
    if (m.id) {
      const p = this.pending.get(m.id); this.pending.delete(m.id);
      if (m.error) p?.reject(new Error(`${p.method}: ${m.error.message}`)); else p?.resolve(m.result);
    } else for (const h of this.handlers) h(m);
  }

  send(method, params = {}, sessionId) {
    if (this.closed) return Promise.reject(new Fail(1, 'Chrome đã đóng'));
    const id = ++this.id;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.pending.delete(id); rej(new Fail(1, `Chrome không trả lời lệnh ${method}`)); }, CMD_TIMEOUT);
      this.pending.set(id, { method, resolve: (v) => { clearTimeout(t); res(v); }, reject: (e) => { clearTimeout(t); rej(e); } });
      this.proc.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
  }

  // Đóng êm để Chrome kịp ghi cookie xuống đĩa.
  async close() {
    if (!this.closed) await this.send('Browser.close').catch(() => {});
    const t = setTimeout(() => this.proc.kill('SIGKILL'), 5000);
    await this.exited;
    clearTimeout(t);
  }
}

class Page {
  static async attach(browser) {
    const { targetInfos } = await browser.send('Target.getTargets');
    const target = targetInfos.find((t) => t.type === 'page');
    const targetId = target?.targetId ?? (await browser.send('Target.createTarget', { url: 'about:blank' })).targetId;
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
    const p = new Page();
    Object.assign(p, { browser, sessionId, status: null, loaded: false });
    const { frameTree } = await p.send('Page.getFrameTree');
    p.frameId = frameTree.frame.id;
    browser.handlers.push((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Page.javascriptDialogOpening') p.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
      if (m.method === 'Page.loadEventFired') p.loaded = true;
      if (m.method === 'Network.responseReceived' && m.params.type === 'Document' && m.params.frameId === p.frameId) p.status = m.params.response.status;
    });
    await p.send('Page.enable');
    await p.send('Network.enable');
    return p;
  }

  send(method, params) { return this.browser.send(method, params, this.sessionId); }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text);
    return r.result.value;
  }

  async goto(url) {
    this.status = null; this.loaded = false;
    const { errorText } = await this.send('Page.navigate', { url });
    if (errorText) throw new Fail(6, `không tải được ${url}: ${errorText}`);
    for (let t = 0; !this.loaded && t < 30000; t += 100) await sleep(100);
    await sleep(300);          // chờ chuyển hướng bằng JS ngay sau khi tải
  }
}

const LOGIN_PATH = /\/(password|login|log-in|signin|sign-in)\/?$/i;

// Tường đăng nhập: HTTP 401, bị chuyển tới trang đăng nhập, hoặc có ô mật khẩu đang hiện.
async function needsLogin(page, url) {
  if (page.status === 401) return true;
  if (LOGIN_PATH.test(new URL(url).pathname)) return false;      // chính trang đăng nhập là trang cần đo
  const now = await page.eval(`({ path: location.pathname, pw: [...document.querySelectorAll('input[type=password]')].some(e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) })`);
  return now.pw || LOGIN_PATH.test(now.path);
}

// Cuộn hết trang để tải ảnh lazy / hiệu ứng hiện dần, chờ font + ảnh, rồi về đầu trang.
const SETTLE = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const go = (y) => scrollTo({ top: y, behavior: 'instant' });
  for (let y = 0, n = 0; y < document.documentElement.scrollHeight && n < 80; y += innerHeight * 0.8, n++) { go(y); await wait(120); }
  await Promise.race([document.fonts.ready, wait(5000)]);
  const pending = () => [...document.images].some(i => !i.complete && i.checkVisibility());
  for (let t = 0; pending() && t < 10000; t += 200) await wait(200);
  go(0); await wait(400);
  return { innerWidth, innerHeight, height: Math.ceil(document.documentElement.scrollHeight) };
})()`;

async function openPage({ url, width }) {
  const browser = await Browser.launch({ headless: true, width });
  try {
    const page = await Page.attach(browser);
    await page.send('Emulation.setDeviceMetricsOverride', { width, height: VIEW_H, deviceScaleFactor: 1, mobile: false });
    await page.goto(url);
    if (await needsLogin(page, url)) throw new Fail(4, 'trang cần đăng nhập / mật khẩu. Nhờ user tự nhập: chạy lệnh "login" với cùng --url, rồi chạy lại.');
    if (page.status >= 400) throw new Fail(6, `trang trả HTTP ${page.status}: ${url}`);
    page.info = await page.eval(SETTLE);
    if (page.info.innerWidth !== width) throw new Fail(1, `innerWidth = ${page.info.innerWidth}, cần ${width}`);
    return page;
  } catch (e) { await browser.close(); throw e; }
}

async function screenshot(page, file, clip) {
  const { data } = await page.send('Page.captureScreenshot', { format: 'png', ...(clip ? { captureBeyondViewport: true, clip: { ...clip, scale: 1 } } : {}) });
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(resolve(file), Buffer.from(data, 'base64'));
}

const writeJson = (file, data) => { mkdirSync(dirname(resolve(file)), { recursive: true }); writeFileSync(resolve(file), JSON.stringify(data)); };

// ---- lệnh ----
const OUTLINE = `(() => {
  const big = (e) => { const b = e.getBoundingClientRect(); return b.width >= innerWidth * 0.5 && b.height >= 40 && e.checkVisibility(); };
  const found = new Set([...document.querySelectorAll('header, footer, section, .shopify-section, main > *')].filter(big));
  if (found.size < 3) {                       // trang không dùng thẻ ngữ nghĩa: đi xuống tới tầng có nhiều khối lớn
    let e = document.body;
    for (let kids = [...e.children].filter(big); kids.length; kids = [...e.children].filter(big)) {
      if (kids.length > 1) { kids.forEach(k => found.add(k)); break; }
      e = kids[0];
    }
  }
  const same = (a, b) => { const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return Math.abs(x.top - y.top) < 2 && Math.abs(x.height - y.height) < 2; };
  const list = [...found].filter(e => { for (let p = e.parentElement; p; p = p.parentElement) if (found.has(p) && same(p, e)) return false; return true; });
  const count = (s) => document.querySelectorAll(s).length;
  const sel = (e) => {
    const parts = [];
    for (; e && e !== document.documentElement; e = e.parentElement) {
      if (e.id && count('#' + CSS.escape(e.id)) === 1) { parts.unshift('#' + CSS.escape(e.id)); break; }
      const t = e.localName, sib = e.parentElement ? [...e.parentElement.children].filter(x => x.localName === t) : [e];
      parts.unshift(sib.length > 1 ? t + ':nth-of-type(' + (sib.indexOf(e) + 1) + ')' : t);
    }
    return parts.join(' > ');
  };
  return list.map(e => {
    const b = e.getBoundingClientRect(), selector = sel(e);
    const h = [...e.querySelectorAll('h1, h2, h3, h4, h5, h6, p, a')].find(x => x.checkVisibility() && x.textContent.trim());
    return { selector, matches: count(selector), tag: e.localName, heading: h ? h.textContent.trim().replace(/\\s+/g, ' ').slice(0, 80) : null,
      rect: [b.left + scrollX, b.top + scrollY, b.width, b.height].map(Math.round) };
  }).sort((a, b) => a.rect[1] - b.rect[1] || b.rect[3] - a.rect[3]).slice(0, 80);
})()`;

async function outline(o) {
  const page = await openPage(o);
  try {
    const sections = await page.eval(OUTLINE);
    const file = join(o.out, `outline-${o.width}.json`);
    writeJson(file, { url: o.url, width: o.width, height: page.info.height, sections });
    return { file, height: page.info.height, sections: sections.length };
  } finally { await page.browser.close(); }
}

function collectorFor(selector) {
  const src = readFileSync(COLLECTOR, 'utf8');
  const out = src.replace(/const ROOT = [^;]*;/, () => `const ROOT = ${JSON.stringify(selector)};`)
    .replace(/const LIMIT = \d+;/, () => `const LIMIT = ${LIMIT};`);
  if (!out.includes(`const ROOT = ${JSON.stringify(selector)};`) || !out.includes(`const LIMIT = ${LIMIT};`)) throw new Fail(1, 'collect-styles.js đổi định dạng: không thay được ROOT / LIMIT');
  return out;
}

async function collect(o) {
  const list = loadSections(o.sections);
  const page = await openPage(o);
  try {
    const done = [], failed = [];
    for (const s of list) {
      let r;
      try { r = await page.eval(collectorFor(s.selector)); } catch (e) { if (e instanceof Fail) throw e; r = { error: e.message }; }
      if (r.error) failed.push({ slug: s.slug, selector: s.selector, error: r.error }); else done.push({ ...s, r });
    }
    const whole = page.info.height <= MAX_SHOT_H;
    const image = whole ? join(o.out, `shots/demo-${o.width}.png`) : null;
    if (whole) await screenshot(page, image, { x: 0, y: 0, width: o.width, height: page.info.height });
    const sections = [];
    for (const { slug, r } of done) {
      const [x, y, width, height] = r.root.rect;
      let shot = { image, origin: [0, 0], refWidth: o.width };
      if (!whole && width > 0 && height > 0) {
        shot = { image: join(o.out, `shots/demo-${o.width}-${slug}.png`), origin: [x, y], refWidth: width };
        await screenshot(page, shot.image, { x, y, width, height: Math.min(height, MAX_SHOT_H) });
      }
      const file = join(o.out, `styles-${o.width}-${slug}.json`);
      writeJson(file, { section: slug, url: o.url, ...r, shot });
      sections.push({ slug, file, texts: r.items.length, icons: r.icons.length, ...(r.items.length >= LIMIT ? { truncated: true } : {}) });
    }
    if (failed.length) process.exitCode = 5;
    return { image, height: page.info.height, sections, failed };
  } finally { await page.browser.close(); }
}

async function shot(o) {
  const page = await openPage(o);
  try {
    for (const [kind, sel] of [['click', o.click], ['hover', o.hover]]) {
      if (!sel) continue;
      const at = await page.eval(`(async () => {
        const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null;
        e.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(r => setTimeout(r, 300));
        const b = e.getBoundingClientRect(); return b.width && b.height ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null;
      })()`);
      if (!at) throw new Fail(5, `không thấy (hoặc đang ẩn): ${sel}`);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
      if (kind === 'click') for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
      await sleep(600);        // chờ transition
    }
    await screenshot(page, o.out);
    return { image: o.out, scrollY: await page.eval('Math.round(scrollY)'), refWidth: o.width };
  } finally { await page.browser.close(); }
}

async function login(o) {
  // UXT_LOGIN_HEADLESS chỉ dành cho test tự động.
  const browser = await Browser.launch({ headless: !!process.env.UXT_LOGIN_HEADLESS, width: 1280 });
  try {
    const page = await Page.attach(browser);
    await page.goto(o.url);
    const until = Date.now() + (o.timeout ?? 600) * 1000;
    const origin = new URL(o.url).origin;
    for (;;) {
      if (browser.closed) throw new Fail(4, 'cửa sổ đã đóng trước khi đăng nhập xong');
      // Trang đang chuyển hướng thì eval có thể lỗi: coi như chưa xong. Đăng nhập qua trang khác (SSO) cũng là chưa xong.
      const ok = await page.eval('location.origin').then(async (now) => now === origin && !(await needsLogin(page, o.url))).catch(() => false);
      if (ok) break;
      if (Date.now() > until) throw new Fail(4, 'hết thời gian chờ user đăng nhập');
      await sleep(1000);
    }
    // Cookie phiên mất khi Chrome đóng → đặt hạn để lần chạy sau còn dùng được.
    const expires = Math.floor(Date.now() / 1000) + LOGIN_COOKIE_DAYS * 86400;
    const { cookies } = await browser.send('Storage.getCookies');
    const session = cookies.filter((c) => c.session).map(({ name, value, domain, path, secure, httpOnly, sameSite }) => ({ name, value, domain, path, secure, httpOnly, sameSite, expires }));
    if (session.length) await browser.send('Storage.setCookies', { cookies: session });
    return { ok: true };
  } finally { await browser.close(); }
}

try {
  const o = parseArgs(process.argv.slice(2));
  console.log(JSON.stringify(await { outline, collect, shot, login }[o.cmd](o), null, 1));
} catch (e) {
  console.error(`demo-measure: ${e.message}`);
  process.exitCode = e instanceof Fail ? e.code : 1;
}
