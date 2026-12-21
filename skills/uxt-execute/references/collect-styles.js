// Thu style text của một section trên trang demo, trả JSON gọn (không dump DOM).
// Cách dùng: thay giá trị ROOT (CSS selector của section) và LIMIT, rồi gửi nguyên đoạn này
// vào javascript_tool. Kết quả: { dpr, viewport, root, items: [...] }.
(() => {
  const ROOT = 'main';   // <- selector section cần đo
  const LIMIT = 60;      // <- số phần tử text tối đa

  const root = document.querySelector(ROOT);
  if (!root) return { error: `không thấy ${ROOT}` };

  const hex = (c) => {
    const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    if (!m) return c;
    const h = '#' + [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
    return m[4] !== undefined && +m[4] < 1 ? `${h} a${(+m[4]).toFixed(2)}` : h;
  };
  const r2 = (n) => Math.round(n * 100) / 100;
  const path = (el) => {
    const parts = [];
    for (let e = el; e && e !== root && parts.length < 4; e = e.parentElement) {
      let p = e.tagName.toLowerCase();
      if (e.id) { p += '#' + e.id; parts.unshift(p); break; }
      const cls = [...e.classList].slice(0, 2).join('.');
      if (cls) p += '.' + cls;
      parts.unshift(p);
    }
    return parts.join(' > ');
  };

  const items = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  });
  const seen = new Set();
  while (walker.nextNode() && items.length < LIMIT) {
    const el = walker.currentNode.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const fs = parseFloat(cs.fontSize);
    // Căn lề chỉ có nghĩa khi có ít nhất một dòng chữ ngắn hơn khung từ 2px.
    const range = document.createRange(); range.selectNodeContents(el);
    const lineWs = [...range.getClientRects()].map(r => r.width).filter(w => w > 0);
    const ta = lineWs.length && rect.width - Math.min(...lineWs) >= 2 ? cs.textAlign : undefined;
    const lhPx = cs.lineHeight === 'normal' ? null : parseFloat(cs.lineHeight);
    items.push({
      sel: path(el),
      text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 50),
      fs: r2(fs),
      fw: cs.fontWeight,
      lh: lhPx === null ? 'normal' : `${Math.round(lhPx / fs * 1000) / 1000}em (${r2(lhPx)}px)`,
      color: hex(cs.color),
      ff: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
      tt: cs.textTransform !== 'none' ? cs.textTransform : undefined,
      ls: cs.letterSpacing !== 'normal' ? cs.letterSpacing : undefined,
      ta,
      rect: [r2(rect.left + scrollX), r2(rect.top + scrollY), r2(rect.width), r2(rect.height)],
    });
  }
  const rr = root.getBoundingClientRect();
  return {
    dpr: devicePixelRatio,
    viewport: [innerWidth, innerHeight],
    root: { sel: ROOT, rect: [r2(rr.left + scrollX), r2(rr.top + scrollY), r2(rr.width), r2(rr.height)], maxWidth: getComputedStyle(root).maxWidth },
    items,
  };
})();
