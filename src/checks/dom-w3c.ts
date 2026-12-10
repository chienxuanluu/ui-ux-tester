import type { Page } from 'playwright';
import type { Catalogue, CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';

export async function checkDomW3c(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  viewport: Viewport
): Promise<CheckResult[]> {
  const audits = await page.evaluate(() => {
    interface Audit {
      checkId: string;
      selector: string;
      componentKey: string;
      snippet: string;
      href?: string;
      src?: string;
      text?: string;
    }

    const out: Audit[] = [];
    const escape = (value: string): string =>
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(value)
        : value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');

    const uniqueSelector = (el: Element): string => {
      if (el.id) return `#${escape(el.id)}`;
      const parts: string[] = [];
      let node: Element | null = el;
      while (node && node.nodeType === 1 && parts.length < 5) {
        const tag = node.tagName.toLowerCase();
        let part = tag;
        if (node.classList.length) {
          part += Array.from(node.classList)
            .slice(0, 4)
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
      return parts.join(' > ');
    };

    const componentKey = (el: Element): string => {
      let node: Element | null = el;
      while (node) {
        if (node.id && node.id.startsWith('shopify-section-')) return `#${node.id}`;
        const cls = Array.from(node.classList).find((c) =>
          /(section|collection|card|header|footer|slider|carousel|testimonial|product|banner|menu|drawer|modal)/i.test(
            c
          )
        );
        if (cls) return `.${cls}`;
        node = node.parentElement;
      }
      return el.tagName.toLowerCase();
    };

    const push = (checkId: string, el: Element): void => {
      const audit: Audit = {
        checkId,
        selector: uniqueSelector(el),
        componentKey: componentKey(el),
        snippet: el.outerHTML.slice(0, 300)
      };
      if (el instanceof HTMLAnchorElement) audit.href = el.getAttribute('href') ?? '';
      if (el instanceof HTMLImageElement) audit.src = el.getAttribute('src') ?? '';
      audit.text = (el.textContent ?? '').trim().slice(0, 80);
      out.push(audit);
    };

    document.querySelectorAll('a[href=""]').forEach((el) => push('dom-w3c.empty-href', el));
    document.querySelectorAll('img:not([alt])').forEach((el) => push('dom-w3c.img-alt', el));

    const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6'));
    let prev = 0;
    for (const h of headings) {
      const level = Number(h.tagName[1]);
      if (prev && level > prev + 1) push('dom-w3c.heading-order', h);
      prev = level;
    }

    document.querySelectorAll('input').forEach((el) => {
      const input = el as HTMLInputElement;
      if (input.type === 'hidden') return;
      const id = input.id;
      const hasLabel =
        (id && document.querySelector(`label[for="${id}"]`)) ||
        input.getAttribute('aria-label') ||
        input.getAttribute('aria-labelledby') ||
        input.closest('label');
      if (!hasLabel) push('dom-w3c.input-label', input);
    });

    return out;
  });

  // html-validate is used as an additional structural signal; custom audits above
  // produce the deterministic findings. Errors are attached as evidence context.
  let htmlValidateErrors: unknown[] = [];
  try {
    const { HtmlValidate } = await import('html-validate');
    const hv = new HtmlValidate({ extends: ['html-validate:recommended'] });
    const report = await hv.validateString(await page.content());
    htmlValidateErrors = report.results.flatMap((r) => r.messages);
  } catch {
    htmlValidateErrors = [];
  }

  const rules = catalogue.rules.filter((r) => r.group === 'dom-w3c' && r.phase === 1);
  const results: CheckResult[] = [];
  for (const rule of rules) {
    const hits = audits.filter((a) => a.checkId === rule.id);
    if (hits.length === 0) {
      results.push({
        id: `${pageId}-${rule.id}`,
        checkId: rule.id,
        pageId,
        status: 'pass',
        expected: rule.title,
        actual: 'no violations',
        evidence: [makeEvidence('dom', { selector: rule.applicability.selector ?? 'document' }, { viewport })],
        standardRef: rule.standard_url,
        severity: rule.severity
      });
      continue;
    }
    for (const hit of hits) {
      results.push({
        id: `${pageId}-${rule.id}-${results.length}`,
        checkId: rule.id,
        pageId,
        status: 'fail',
        expected: rule.title,
        actual: hit.snippet,
        evidence: [
          makeEvidence(
            'dom',
            {
              selector: hit.selector,
              componentKey: hit.componentKey,
              property: rule.id,
              snippet: hit.snippet,
              href: hit.href,
              src: hit.src,
              text: hit.text,
              htmlValidateErrors: htmlValidateErrors.length
            },
            { viewport }
          )
        ],
        standardRef: rule.standard_url,
        severity: rule.severity
      });
    }
  }
  return results;
}