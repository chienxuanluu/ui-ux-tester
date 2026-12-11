import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import type { Finding, Viewport } from '../types/domain.js';
import { makeEvidence } from './evidence.js';
import { clearMeasureOverlays, drawSize } from './measure-overlay.js';

export interface CaptureFindingOptions {
  evidenceDir: string;
  viewport: Viewport;
}

function safeName(value: string): string {
  return value.replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '') || 'finding';
}

/** Record that no visual could be captured, so the finding never looks visually verified. */
function markMissingVisual(finding: Finding, reason: string, viewport: Viewport): void {
  finding.evidence = finding.evidence ?? [];
  const alreadyMarked = finding.evidence.some(
    (e) => (e.content as Record<string, unknown> | undefined)?.missingVisual === true
  );
  if (alreadyMarked) return;
  finding.evidence.push(
    makeEvidence('manual', { missingVisual: true, reason, selector: finding.location.selector }, { viewport, source: 'capture' })
  );
}

function hasVisual(finding: Finding): boolean {
  return (finding.evidence ?? []).some((e) => e.type === 'screenshot' && Boolean(e.path));
}

function annotationDetail(finding: Finding): string {
  const actual = String(finding.actual ?? '');
  const contrast = actual.match(
    /contrast of ([0-9.]+).*foreground color: (#[0-9a-f]+), background color: (#[0-9a-f]+)/i
  );
  if (contrast) return `${contrast[1]}:1 · fg ${contrast[2]} · bg ${contrast[3]}`;
  const target = actual.match(/Target has insufficient size \(([^)]+)\)/i);
  if (target) return `target ${target[1]} < 24px`;
  const checkId = String(finding.checkId ?? '');
  if (checkId === 'dom-w3c.empty-href') return 'href=""';
  if (checkId.endsWith('image-alt')) return 'alt missing';
  if (checkId === 'a11y.scrollable-region-focusable') return 'scrollable region not focusable';
  const compact = actual.replace(/\s+/g, ' ').trim();
  return compact.length > 140 ? `${compact.slice(0, 137)}…` : compact;
}

/**
 * Capture a tight element crop plus an annotated context shot around the
 * element. The context shot is the primary evidence: it shows where the bug is
 * without forcing the dev to scan a full-page screenshot.
 */
export async function captureFindingEvidence(
  page: Page,
  finding: Finding,
  opts: CaptureFindingOptions
): Promise<void> {
  const selector = finding.location.selector;
  if (!selector || selector === 'document') return;
  finding.evidence = finding.evidence ?? [];

  try {
    await captureInner(page, finding, opts, selector);
  } catch {
    // Evidence is best effort: the finding itself must survive any capture failure.
  }
  if (!hasVisual(finding)) {
    markMissingVisual(finding, 'element not available for screenshot at capture time', opts.viewport);
  }
}

async function captureInner(
  page: Page,
  finding: Finding,
  opts: CaptureFindingOptions,
  selector: string
): Promise<void> {
  const locator = page.locator(selector).first();
  if ((await locator.count()) === 0) return;

  await locator.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => undefined);
  const box = await locator.boundingBox();
  if (!box) return;

  fs.mkdirSync(opts.evidenceDir, { recursive: true });
  const base = safeName(finding.id);
  const elementPath = path.join(opts.evidenceDir, `${base}-element.jpg`);
  const contextPath = path.join(opts.evidenceDir, `${base}-context.jpg`);

  // Tight crop first, before the highlight overlay is added.
  await locator
    .screenshot({ path: elementPath, type: 'jpeg', quality: 85, timeout: 5000 })
    .catch(() => undefined);
  if (fs.existsSync(elementPath)) {
    finding.evidence.push(
      makeEvidence(
        'screenshot',
        { kind: 'element', selector, label: finding.title },
        { viewport: opts.viewport, path: elementPath }
      )
    );
  }

  const detail = annotationDetail(finding);
  const evidenceProperty = (finding.evidence?.[0]?.content as Record<string, unknown> | undefined)?.property;
  if (finding.checkId === 'a11y.target-size' || evidenceProperty === 'width' || evidenceProperty === 'height') {
    await drawSize(page, selector, detail || finding.title);
  }
  await page
    .evaluate(
      ({ selector, label, detail }) => {
        const el = document.querySelector(selector);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const highlight = document.createElement('div');
        highlight.id = '__uiux_highlight__';
        Object.assign(highlight.style, {
          position: 'fixed',
          left: `${rect.left - 4}px`,
          top: `${rect.top - 4}px`,
          width: `${Math.max(rect.width + 8, 8)}px`,
          height: `${Math.max(rect.height + 8, 8)}px`,
          border: '3px solid #e11d48',
          borderRadius: '4px',
          boxShadow: '0 0 0 4px rgba(225,29,72,.25)',
          zIndex: '2147483647',
          pointerEvents: 'none'
        });
        const tag = document.createElement('div');
        tag.id = '__uiux_highlight_label__';
        tag.textContent = detail ? `${label} — ${detail}` : label;
        Object.assign(tag.style, {
          position: 'fixed',
          left: `${Math.max(8, rect.left)}px`,
          top: `${Math.max(8, rect.top - 34)}px`,
          maxWidth: '460px',
          padding: '4px 8px',
          borderRadius: '4px',
          background: '#e11d48',
          color: '#fff',
          font: '600 12px system-ui, -apple-system, sans-serif',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          zIndex: '2147483648',
          pointerEvents: 'none'
        });
        document.body.append(highlight, tag);
      },
      { selector, label: finding.title, detail }
    )
    .catch(() => undefined);

  try {
    const scroll = await page.evaluate(() => ({
      x: window.scrollX,
      y: window.scrollY,
      vw: window.innerWidth,
      vh: window.innerHeight
    }));
    const pad = 96;
    const x = Math.max(0, box.x + scroll.x - pad);
    const y = Math.max(0, box.y + scroll.y - pad);
    const width = Math.max(1, Math.min(box.width + pad * 2, scroll.vw));
    const height = Math.max(1, Math.min(box.height + pad * 2, scroll.vh));
    await page.screenshot({
      path: contextPath,
      type: 'jpeg',
      quality: 85,
      clip: { x, y, width, height }
    });
    if (fs.existsSync(contextPath)) {
      finding.evidence.push(
        makeEvidence(
          'screenshot',
          { kind: 'context', selector, label: finding.title, detail, box, annotation: true },
          { viewport: opts.viewport, path: contextPath }
        )
      );
    }
  } catch {
    // Context capture is best effort; the element crop and full-page shot remain.
  } finally {
    await page
      .evaluate(() => {
        document.getElementById('__uiux_highlight__')?.remove();
        document.getElementById('__uiux_highlight_label__')?.remove();
      })
      .catch(() => undefined);
    await clearMeasureOverlays(page);
  }
}