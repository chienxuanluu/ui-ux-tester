// Chạy: node --test 'tests/*.test.mjs'     (cần Google Chrome)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/chrome.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(ROOT, 'scripts/demo-measure.mjs');
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;font-family:Arial} section,header,footer{display:block;padding:20px}
h1{font-size:48px;line-height:1.2;margin:0;color:#1a1a1a} #tall{height:1800px} #tab:hover{background:#f00}
@media(max-width:600px){h1{font-size:30px}}
</style></head><body>
<header id="top"><a href="/">Logo</a></header>
<main>
  <section id="hero"><h1>Xin chào</h1><p>Mô tả ngắn</p></section>
  <section data-x="it's $&"><h2>Đặc biệt</h2></section>
  <section id="tall"><h2>Cao</h2></section>
  <section id="lazy"><h2>Ảnh</h2><img loading="lazy" src="/lazy.gif" width="100" height="100">
    <button id="tab" onclick="document.getElementById('panel').hidden=false">Mở</button><p id="panel" hidden>Nội dung tab</p></section>
</main><footer id="bottom"><p>Chân trang</p></footer></body></html>`;

let server, base, dir, hits;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'uxt-test-'));
  hits = {};
  server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    hits[path] = (hits[path] ?? 0) + 1;
    const html = (body, code = 200, headers = {}) => { res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', ...headers }); res.end(body); };
    const authed = /demo_auth=1/.test(req.headers.cookie ?? '');
    if (path === '/') return html(PAGE);
    if (path === '/lazy.gif') { res.writeHead(200, { 'content-type': 'image/gif' }); return res.end(GIF); }
    if (path === '/alert') return html(PAGE.replace('<main>', '<script>alert("x");confirm("y")</script><main>'));
    if (path === '/long') return html(PAGE.replace('height:1800px', 'height:17000px'));
    if (path === '/private') return authed ? html(PAGE) : html('', 302, { location: '/password' });
    // Giả lập user nhập mật khẩu: trang tự đặt cookie PHIÊN rồi chuyển tiếp sau 0,5s.
    if (path === '/password') return html('<form><input type="password"></form><script>setTimeout(()=>{if(location.hash!=="#stay"){document.cookie="demo_auth=1;path=/";location="/private"}},500)</script>');
    if (path === '/wall') return html('<form><input type="password"></form>');
    if (path === '/401') return html('no', 401);
    return html('<h1>Không thấy</h1>', 404);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); server.closeAllConnections(); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });

let runs = 0;   // mỗi lần chạy một profile riêng để test song song được
const run = (args, env = {}) => new Promise((resolve) => {
  execFile(process.execPath, [SCRIPT, ...args], { env: { ...process.env, UXT_CHROME_PROFILE: join(dir, `profile-${++runs}`), ...env }, timeout: 90000 }, (err, stdout, stderr) => {
    let json = null; try { json = JSON.parse(stdout); } catch { /* không phải JSON */ }
    resolve({ code: err ? err.code : 0, json, stdout, stderr });
  });
});
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const sectionsFile = (name, list) => { const p = join(dir, name); writeFileSync(p, JSON.stringify(list)); return p; };
const pngSize = (p) => { const b = readFileSync(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe('demo-measure', { concurrency: 3 }, () => {
test('sai tham số → mã 2', async () => {
  assert.equal((await run([])).code, 2);
  assert.equal((await run(['collect', '--url', base])).code, 2);
  const bad = sectionsFile('bad.json', [{ slug: '../x', selector: '#hero' }]);
  assert.equal((await run(['collect', '--url', base, '--width', '1440', '--sections', bad, '--out', dir])).code, 2);
});

test('findChrome: không có file nào → null', () => {
  assert.equal(findChrome(['/khong/co/chrome', undefined]), null);
});

test('outline: đủ section theo thứ tự, selector chỉ đúng một phần tử', async () => {
  const out = join(dir, 'outline');
  const r = await run(['outline', '--url', base, '--width', '1440', '--out', out]);
  assert.equal(r.code, 0, r.stderr);
  const o = readJson(join(out, 'outline-1440.json'));
  const heads = o.sections.map((s) => s.heading);
  assert.deepEqual(heads.filter((h) => ['Xin chào', 'Đặc biệt', 'Cao', 'Ảnh'].includes(h)), ['Xin chào', 'Đặc biệt', 'Cao', 'Ảnh']);
  assert.ok(o.sections.some((s) => s.selector === '#top') && o.sections.some((s) => s.selector === '#bottom'));
  assert.ok(o.sections.every((s) => s.matches === 1));
});

test('collect: đúng định dạng, viewport, ảnh lazy, selector có nháy và $, hai độ rộng không ghi đè', async () => {
  const out = join(dir, 'collect');
  const f = sectionsFile('ok.json', [{ slug: 'hero', selector: '#hero' }, { slug: 'dac-biet', selector: `[data-x="it's $&"]` }]);
  const r = await run(['collect', '--url', base, '--width', '1440', '--sections', f, '--out', out]);
  assert.equal(r.code, 0, r.stderr);
  const hero = readJson(join(out, 'styles-1440-hero.json'));
  assert.equal(hero.section, 'hero');
  assert.equal(hero.viewport[0], 1440);
  assert.equal(hero.dpr, 1);
  const h1 = hero.items.find((i) => i.text === 'Xin chào');
  assert.equal(h1.fs, 48);
  assert.equal(h1.lh, '1.2em (57.6px)');
  assert.equal(h1.color, '#1A1A1A');
  assert.equal(readJson(join(out, 'styles-1440-dac-biet.json')).items[0].text, 'Đặc biệt');
  const [w, h] = pngSize(join(out, 'shots/demo-1440.png'));
  assert.equal(w, 1440);
  assert.ok(h > 1900, `ảnh cả trang, cao ${h}`);
  assert.ok(hits['/lazy.gif'] >= 1, 'ảnh lazy đã tải');

  const m = await run(['collect', '--url', base, '--width', '375', '--sections', f, '--out', out]);
  assert.equal(m.code, 0, m.stderr);
  assert.equal(readJson(join(out, 'styles-375-hero.json')).items.find((i) => i.text === 'Xin chào').fs, 30);
  assert.equal(readJson(join(out, 'styles-1440-hero.json')).viewport[0], 1440);
});

test('collect: selector sai → mã 5, section còn lại vẫn đo', async () => {
  const out = join(dir, 'missing');
  const f = sectionsFile('miss.json', [{ slug: 'khong', selector: '#khong-co' }, { slug: 'hong', selector: '##' }, { slug: 'hero', selector: '#hero' }]);
  const r = await run(['collect', '--url', base, '--width', '1440', '--sections', f, '--out', out]);
  assert.equal(r.code, 5);
  assert.deepEqual(r.json.failed.map((x) => x.slug), ['khong', 'hong']);
  assert.ok(existsSync(join(out, 'styles-1440-hero.json')));
  assert.ok(!existsSync(join(out, 'styles-1440-khong.json')));
});

test('trang quá cao → chụp theo section, ghi góc section', async () => {
  const out = join(dir, 'long');
  const f = sectionsFile('long.json', [{ slug: 'hero', selector: '#hero' }]);
  const r = await run(['collect', '--url', `${base}/long`, '--width', '1440', '--sections', f, '--out', out]);
  assert.equal(r.code, 0, r.stderr);
  assert.equal(r.json.image, null);
  const hero = readJson(join(out, 'styles-1440-hero.json'));
  assert.deepEqual(hero.shot.origin, hero.root.rect.slice(0, 2));
  assert.ok(existsSync(join(out, 'shots/demo-1440-hero.png')));
});

test('alert() khi tải không làm treo', async () => {
  const r = await run(['outline', '--url', `${base}/alert`, '--width', '1440', '--out', join(dir, 'alert')]);
  assert.equal(r.code, 0, r.stderr);
});

test('404 và lỗi mạng → mã 6', async () => {
  assert.equal((await run(['outline', '--url', `${base}/khong-co`, '--width', '1440', '--out', dir])).code, 6);
  assert.equal((await run(['outline', '--url', 'http://127.0.0.1:1/', '--width', '1440', '--out', dir])).code, 6);
});

test('trang cần mật khẩu → mã 4', async () => {
  const env = { UXT_CHROME_PROFILE: join(dir, 'profile-wall') };
  for (const p of ['/wall', '/401', '/private']) {
    const r = await run(['outline', '--url', base + p, '--width', '1440', '--out', dir], env);
    assert.equal(r.code, 4, `${p}: ${r.stderr}`);
  }
});

test('login: cookie phiên còn cho lần chạy sau', async () => {
  const env = { UXT_CHROME_PROFILE: join(dir, 'profile-login'), UXT_LOGIN_HEADLESS: '1' };
  const l = await run(['login', '--url', `${base}/private`], env);
  assert.equal(l.code, 0, l.stderr);
  const r = await run(['outline', '--url', `${base}/private`, '--width', '1440', '--out', join(dir, 'priv')], env);
  assert.equal(r.code, 0, r.stderr);
});

test('login: hết giờ chờ → mã 4', async () => {
  const env = { UXT_CHROME_PROFILE: join(dir, 'profile-timeout'), UXT_LOGIN_HEADLESS: '1' };
  assert.equal((await run(['login', '--url', `${base}/wall`, '--timeout', '3'], env)).code, 4);
});

test('shot: click mở tab, chụp viewport', async () => {
  const out = join(dir, 'shot.png');
  const r = await run(['shot', '--url', base, '--width', '1440', '--click', '#tab', '--hover', '#tab', '--out', out]);
  assert.equal(r.code, 0, r.stderr);
  assert.equal(pngSize(out)[0], 1440);
  assert.ok(r.json.scrollY > 0);
  assert.equal((await run(['shot', '--url', base, '--width', '1440', '--click', '#khong', '--out', out])).code, 5);
});

test('đầu ra chạy được với compare-texts.mjs', async () => {
  const out = join(dir, 'cmp');
  const f = sectionsFile('cmp.json', [{ slug: 'hero', selector: '#hero' }]);
  assert.equal((await run(['collect', '--url', base, '--width', '1440', '--sections', f, '--out', out])).code, 0);
  const figma = join(dir, 'texts.json');
  writeFileSync(figma, JSON.stringify([{ section: 'hero', text: 'Xin chào', fs: 40, fw: 700, lh: '1.2em', color: '#1A1A1A', ff: 'Arial', rect: [20, 20, 1400, 58] }]));
  const res = await new Promise((r) => execFile(process.execPath, [join(ROOT, 'scripts/compare-texts.mjs'), '--figma', figma, '--demo', join(out, 'styles-1440-hero.json')], (e, so, se) => r({ e, so, se })));
  assert.equal(res.e, null, res.se);
  const c = JSON.parse(res.so);
  assert.equal(c.summary.matched, 1);
  assert.deepEqual(c.groups.map((g) => [g.prop, g.demo]), [['font-size', '48px']]);
});
});
