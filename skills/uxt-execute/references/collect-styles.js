// Thu style text của một section trên trang demo, trả JSON gọn (không dump DOM).
// Cách dùng: thay giá trị ROOT (CSS selector của section) và LIMIT, rồi gửi nguyên đoạn này
// vào javascript_tool. Kết quả: { dpr, viewport, root, items: [...], nodes: [...], icons: [...] }.
//   items[].n   : chỉ số của phần tử text trong nodes (để đo spacing giữa các phần tử).
//   items[].ln  : số dòng hiển thị; items[].cut: chữ bị cắt / tràn khỏi khung.
//   nodes[i]    : [chỉ số cha (-1 = ROOT), x, y, w, h] — chỉ các tổ tiên của phần tử text, đến ROOT.
//   icons[]     : { r: [x, y, w, h], c: màu, t: thẻ } — svg / ảnh nhỏ / icon font 8–64px.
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

  const nodes = [], nodeIdx = new Map();
  const nodeOf = (el) => {                       // ghi phần tử và các tổ tiên đến ROOT, trả chỉ số
    if (nodeIdx.has(el)) return nodeIdx.get(el);
    const parent = el === root ? -1 : nodeOf(el.parentElement);
    const b = el.getBoundingClientRect();
    const i = nodes.length;
    nodes.push([parent, Math.round(b.left + scrollX), Math.round(b.top + scrollY), Math.round(b.width), Math.round(b.height)]);
    nodeIdx.set(el, i);
    return i;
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
    // Số dòng: số mốc top khác nhau (lệch > 2px) của các dòng chữ.
    const tops = [...range.getClientRects()].filter(r => r.width > 0).map(r => r.top).sort((a, b) => a - b);
    const ln = tops.reduce((n, t, i) => (i === 0 || t - tops[i - 1] > 2 ? n + 1 : n), 0) || undefined;
    // Bị cắt / tràn: khung giới hạn (ellipsis, line-clamp, overflow ẩn) mà nội dung lớn hơn khung.
    const clips = cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none') || cs.overflow !== 'visible';
    const cut = clips && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) ? true : undefined;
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
      ta, ln, cut,
      n: nodeOf(el),
      rect: [r2(rect.left + scrollX), r2(rect.top + scrollY), r2(rect.width), r2(rect.height)],
    });
  }
  // Icon: svg, ảnh nhỏ, icon font (8–64px), bỏ phần tử nằm trong icon đã lấy.
  const icons = [], iconEls = [];
  for (const el of root.querySelectorAll('svg, img, i, span[class*="icon"], [class*="icon"]')) {
    if (iconEls.some(p => p.contains(el))) continue;
    const b = el.getBoundingClientRect();
    if (b.width < 8 || b.height < 8 || b.width > 64 || b.height > 64) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    if (el.tagName !== 'svg' && el.tagName !== 'IMG' && el.textContent.trim().length > 2) continue;   // có chữ → không phải icon
    let c = null;
    if (el.tagName === 'svg') {
      const shape = el.querySelector('path, circle, rect, polygon, line, polyline, ellipse');
      const fill = shape ? getComputedStyle(shape).fill : cs.fill;
      const stroke = shape ? getComputedStyle(shape).stroke : cs.stroke;
      c = hex(fill && fill !== 'none' ? fill : stroke && stroke !== 'none' ? stroke : cs.color);
    } else if (el.tagName !== 'IMG') c = hex(cs.color);
    iconEls.push(el);
    icons.push({ r: [Math.round(b.left + scrollX), Math.round(b.top + scrollY), Math.round(b.width), Math.round(b.height)], c, t: el.tagName.toLowerCase() });
  }

  const rr = root.getBoundingClientRect();
  return {
    dpr: devicePixelRatio,
    viewport: [innerWidth, innerHeight],
    root: { sel: ROOT, rect: [r2(rr.left + scrollX), r2(rr.top + scrollY), r2(rr.width), r2(rr.height)], maxWidth: getComputedStyle(root).maxWidth },
    items,
    nodes,
    icons,
  };
})();
