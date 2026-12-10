import type { Page } from 'playwright';
import type { Catalogue, CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';

interface FocusInfo {
  selector: string;
  path: string;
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
  let prevPath = '';
  let repeats = 0;
  let trap = false;
  const steps = Math.min(Math.max(interactiveCount + 5, 10), 80);

  for (let i = 0; i < steps; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const escape = (value: string): string =>
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(value)
          : value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
      const parts: string[] = [];
      let node: Element | null = el;
      while (node && node.nodeType === 1 && parts.length < 5) {
        let part = node.tagName.toLowerCase();
        if (node.classList.length) {
          part += Array.from(node.classList)
            .slice(0, 3)
            .map((c) => `.${escape(c)}`)
            .join('');
        }
        const parent: Element | null = node.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children).filter((c: Element) => c.tagName === node!.tagName);
          if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
        }
        parts.unshift(part);
        node = parent;
      }
      const path = parts.join(' > ');
      return {
        selector: path,
        path,
        outlineStyle: cs.outlineStyle,
        outlineWidth: parseFloat(cs.outlineWidth) || 0,
        boxShadow: cs.boxShadow
      };
    });
    if (!info) break;
    visited.push(info);
    if (info.path === prevPath) {
      repeats += 1;
    } else {
      repeats = 0;
      prevPath = info.path;
    }
    if (repeats >= 3) {
      trap = true;
      break;
    }
  }

  // Keyboard operability
  if (keyboardRule) {
    const unreachable = interactiveCount > 0 && visited.length === 0;
    const insufficient = interactiveCount > 5 && visited.length < Math.min(5, interactiveCount);
    const fail = unreachable || (trap && visited.length >= 5);
    const status = fail ? 'fail' : trap || insufficient ? 'unknown' : 'pass';
    const actual = unreachable
      ? 'no focusable element reached'
      : fail
        ? 'keyboard focus appears trapped'
        : trap
          ? `possible keyboard trap after ${visited.length} steps; manual review required`
          : insufficient
            ? `only ${visited.length}/${interactiveCount} elements reached; manual review required`
            : `sampled ${visited.length}/${interactiveCount} elements by Tab; no trap observed`;
    results.push({
      id: `${pageId}-a11y-keyboard`,
      checkId: 'a11y.keyboard',
      pageId,
      status,
      expected: 'All interactive elements keyboard reachable; no trap',
      actual,
      evidence: [
        makeEvidence(
          'dom',
          {
            selector: 'document',
            property: 'keyboard',
            visited: visited.length,
            interactiveCount,
            trap,
            seenPaths: visited.slice(0, 10).map((v) => v.path)
          },
          { viewport }
        )
      ],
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