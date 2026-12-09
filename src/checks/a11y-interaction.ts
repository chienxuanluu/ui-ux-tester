import type { Page } from 'playwright';
import type { Catalogue, CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';

interface FocusInfo {
  selector: string;
  outlineStyle: string;
  outlineWidth: number;
  boxShadow: string;
}

/**
 * Automated approximation of manual WCAG keyboard (2.1.1) and focus-visible (2.4.7) checks.
 * Tab-through interactive elements, detect traps/unreachable focus, and verify a visible
 * focus indicator. Complex screen-reader flows still need manual review.
 */
export async function checkKeyboardFocus(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  viewport: Viewport
): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const keyboardRule = catalogue.rules.find((r) => r.id === 'a11y.keyboard');
  const focusRule = catalogue.rules.find((r) => r.id === 'a11y.focus-visible');

  const interactiveCount = await page.evaluate(
    () =>
      document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')
        .length
  );

  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const visited: FocusInfo[] = [];
  let prev = '';
  let trap = false;
  const steps = Math.min(interactiveCount + 5, 60);

  for (let i = 0; i < steps; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const selector =
        el.tagName.toLowerCase() +
        (el.id ? `#${el.id}` : '') +
        (el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : '');
      return {
        selector,
        outlineStyle: cs.outlineStyle,
        outlineWidth: parseFloat(cs.outlineWidth) || 0,
        boxShadow: cs.boxShadow
      };
    });
    if (!info) break;
    if (info.selector === prev) {
      trap = true;
      break;
    }
    prev = info.selector;
    visited.push(info);
  }

  // Keyboard operability
  if (keyboardRule) {
    const unreachable = interactiveCount > 0 && visited.length === 0;
    const fail = trap || unreachable;
    results.push({
      id: `${pageId}-a11y-keyboard`,
      checkId: 'a11y.keyboard',
      pageId,
      status: fail ? 'fail' : 'pass',
      expected: 'All interactive elements keyboard reachable; no trap',
      actual: trap ? 'keyboard trap detected' : unreachable ? 'no focusable element reached' : `${visited.length}/${interactiveCount} elements reached by Tab`,
      evidence: [makeEvidence('dom', { selector: 'document', property: 'keyboard', visited: visited.length, interactiveCount, trap }, { viewport })],
      standardRef: keyboardRule.standard_url,
      severity: keyboardRule.severity
    });
  }

  // Focus visible
  if (focusRule) {
    const missing = visited.filter((v) => v.outlineStyle === 'none' && v.boxShadow === 'none');
    if (visited.length === 0) {
      results.push({
        id: `${pageId}-a11y-focus-visible`,
        checkId: 'a11y.focus-visible',
        pageId,
        status: 'unknown',
        expected: 'Visible focus indicator on interactive elements',
        actual: 'no focused element observed',
        evidence: [makeEvidence('dom', { selector: 'document', property: 'focus-visible' }, { viewport })],
        standardRef: focusRule.standard_url,
        severity: focusRule.severity
      });
    } else if (missing.length === 0) {
      results.push({
        id: `${pageId}-a11y-focus-visible`,
        checkId: 'a11y.focus-visible',
        pageId,
        status: 'pass',
        expected: 'Visible focus indicator',
        actual: `${visited.length} focused elements have indicator`,
        evidence: [makeEvidence('computed', { selector: 'document', property: 'focus-visible', visited: visited.length }, { viewport })],
        standardRef: focusRule.standard_url,
        severity: focusRule.severity
      });
    } else {
      missing.forEach((v, i) => {
        results.push({
          id: `${pageId}-a11y-focus-visible-${i}`,
          checkId: 'a11y.focus-visible',
          pageId,
          status: 'fail',
          expected: 'Visible focus indicator',
          actual: `no outline/box-shadow on ${v.selector}`,
          evidence: [makeEvidence('computed', { selector: v.selector, property: 'focus-visible', outlineStyle: v.outlineStyle, boxShadow: v.boxShadow }, { viewport })],
          standardRef: focusRule.standard_url,
          severity: focusRule.severity
        });
      });
    }
  }

  return results;
}