const OVERLAY_ATTR = 'data-uiux-measure';

function overlayStyles(): string {
  return `${OVERLAY_ATTR}{position:fixed;z-index:2147483646;pointer-events:none}`;
}

async function installStyles(page: import('playwright').Page): Promise<void> {
  await page
    .evaluate((css) => {
      if (document.getElementById('__uiux_measure_style__')) return;
      const style = document.createElement('style');
      style.id = '__uiux_measure_style__';
      style.textContent = css;
      document.head.append(style);
    }, overlayStyles())
    .catch(() => undefined);
}

export async function scrollGapIntoView(page: import('playwright').Page, selector: string): Promise<void> {
  await page
    .evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      window.scrollBy(0, rect.bottom - window.innerHeight / 2);
    }, selector)
    .catch(() => undefined);
}

export async function drawGap(
  page: import('playwright').Page,
  selectorA: string,
  selectorB: string,
  label: string
): Promise<void> {
  await installStyles(page);
  await page
    .evaluate(
      ({ selectorA, selectorB, label, attr }) => {
        const a = document.querySelector(selectorA);
        const b = document.querySelector(selectorB);
        if (!a || !b) return;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const vertical = rb.top >= ra.bottom || ra.top >= rb.bottom;
        const add = (styles: Partial<CSSStyleDeclaration>, text?: string): HTMLDivElement => {
          const div = document.createElement('div');
          div.setAttribute(attr, '1');
          Object.assign(div.style, styles);
          if (text !== undefined) div.textContent = text;
          document.body.append(div);
          return div;
        };
        const outline = (rect: DOMRect): void => {
          add({
            left: `${rect.left - 2}px`,
            top: `${rect.top - 2}px`,
            width: `${rect.width + 4}px`,
            height: `${rect.height + 4}px`,
            border: '1px dashed rgba(225,29,72,.7)',
            borderRadius: '4px'
          });
        };
        outline(ra);
        outline(rb);

        if (vertical) {
          const x = Math.min(Math.max(ra.left, rb.left) + 24, window.innerWidth - 30);
          const y1 = Math.min(ra.bottom, rb.bottom);
          const y2 = Math.max(ra.top, rb.top);
          add({
            left: `${x}px`,
            top: `${y1}px`,
            width: '2px',
            height: `${Math.max(1, y2 - y1)}px`,
            background: '#e11d48'
          });
          for (const y of [y1, y2]) {
            add({
              left: `${x - 6}px`,
              top: `${y - 1}px`,
              width: '14px',
              height: '2px',
              background: '#e11d48'
            });
          }
          const mid = y1 + (y2 - y1) / 2;
          add(
            {
              left: `${x + 8}px`,
              top: `${Math.max(8, mid - 12)}px`,
              maxWidth: '360px',
              padding: '4px 8px',
              borderRadius: '4px',
              background: '#e11d48',
              color: '#fff',
              font: '600 12px system-ui, -apple-system, sans-serif',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            },
            label
          );
        } else {
          const y = Math.min(Math.max(ra.top, rb.top) + 20, window.innerHeight - 24);
          const x1 = Math.min(ra.right, rb.right);
          const x2 = Math.max(ra.left, rb.left);
          add({
            left: `${x1}px`,
            top: `${y}px`,
            width: `${Math.max(1, x2 - x1)}px`,
            height: '2px',
            background: '#e11d48'
          });
          for (const x of [x1, x2]) {
            add({
              left: `${x - 1}px`,
              top: `${y - 6}px`,
              width: '2px',
              height: '14px',
              background: '#e11d48'
            });
          }
          add(
            {
              left: `${Math.max(8, (x1 + x2) / 2 - 60)}px`,
              top: `${y + 8}px`,
              maxWidth: '360px',
              padding: '4px 8px',
              borderRadius: '4px',
              background: '#e11d48',
              color: '#fff',
              font: '600 12px system-ui, -apple-system, sans-serif',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            },
            label
          );
        }
      },
      { selectorA, selectorB, label, attr: OVERLAY_ATTR }
    )
    .catch(() => undefined);
}

export async function drawSize(
  page: import('playwright').Page,
  selector: string,
  label: string
): Promise<void> {
  await installStyles(page);
  await page
    .evaluate(
      ({ selector, label, attr }) => {
        const el = document.querySelector(selector);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const add = (styles: Partial<CSSStyleDeclaration>, text?: string): void => {
          const div = document.createElement('div');
          div.setAttribute(attr, '1');
          Object.assign(div.style, styles);
          if (text !== undefined) div.textContent = text;
          document.body.append(div);
        };
        add({
          left: `${rect.left - 2}px`,
          top: `${rect.top - 2}px`,
          width: `${rect.width + 4}px`,
          height: `${rect.height + 4}px`,
          border: '2px solid #e11d48',
          borderRadius: '4px'
        });
        const widthTop = rect.top > 28 ? rect.top - 18 : rect.bottom + 10;
        add({
          left: `${rect.left}px`,
          top: `${widthTop}px`,
          width: `${Math.max(1, rect.width)}px`,
          height: '2px',
          background: '#e11d48'
        });
        add(
          {
            left: `${rect.left}px`,
            top: `${widthTop - 18}px`,
            padding: '3px 7px',
            borderRadius: '4px',
            background: '#e11d48',
            color: '#fff',
            font: '600 12px system-ui, -apple-system, sans-serif',
            whiteSpace: 'nowrap'
          },
          `${Math.round(rect.width)}px wide`
        );
        const heightLeft = rect.left > 110 ? rect.left - 64 : rect.right + 8;
        add({
          left: `${heightLeft}px`,
          top: `${rect.top}px`,
          width: '2px',
          height: `${Math.max(1, rect.height)}px`,
          background: '#e11d48'
        });
        add(
          {
            left: `${Math.max(8, heightLeft - 4)}px`,
            top: `${rect.top + rect.height / 2 - 12}px`,
            padding: '3px 7px',
            borderRadius: '4px',
            background: '#e11d48',
            color: '#fff',
            font: '600 12px system-ui, -apple-system, sans-serif',
            whiteSpace: 'nowrap'
          },
          `${Math.round(rect.height)}px`
        );
        add(
          {
            left: `${Math.max(8, rect.left)}px`,
            top: `${Math.max(8, rect.top - 40)}px`,
            padding: '4px 8px',
            borderRadius: '4px',
            background: '#e11d48',
            color: '#fff',
            font: '600 12px system-ui, -apple-system, sans-serif',
            whiteSpace: 'nowrap',
            maxWidth: '420px',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          },
          label
        );
      },
      { selector, label, attr: OVERLAY_ATTR }
    )
    .catch(() => undefined);
}

export async function clearMeasureOverlays(page: import('playwright').Page): Promise<void> {
  await page
    .evaluate((attr) => {
      document.querySelectorAll(`[${attr}]`).forEach((el) => el.remove());
    }, OVERLAY_ATTR)
    .catch(() => undefined);
}