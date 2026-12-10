import { describe, it, expect } from 'vitest';
import { renderHtml } from '../../src/report/render-html.js';
import { renderMarkdown } from '../../src/report/render-md.js';
import { stateWithFinding, validFinding, validState } from '../fixtures/sample-state.js';

describe('report rendering', () => {
  it('HTML has navigation tabs, summary cards, filters and finding details', () => {
    const html = renderHtml(stateWithFinding);
    expect(html).toContain('data-tab="overview"');
    expect(html).toContain('data-tab="findings"');
    expect(html).toContain('data-tab="pages"');
    expect(html).toContain('data-tab="retest"');
    expect(html).toContain('id="search"');
    expect(html).toContain('class="finding');
    expect(html).toContain('aria-expanded');
    expect(html).toContain('data-theme');
  });

  it('counts findings per page and viewport, not per page id only', () => {
    const desktop = { width: 1440, height: 900, name: 'desktop' as const };
    const mobile = { width: 390, height: 844, name: 'mobile' as const };
    const state = {
      ...validState,
      session: {
        ...validState.session,
        pages: [
          { id: 'home', status: 'completed' as const, viewport: desktop, url: 'http://x/', startedAt: '' },
          { id: 'home', status: 'completed' as const, viewport: mobile, url: 'http://x/', startedAt: '' }
        ]
      },
      findings: [
        { ...validFinding, id: 'desktop-finding', location: { selector: '.a', viewport: desktop } },
        { ...validFinding, id: 'mobile-finding', location: { selector: '.b', viewport: mobile } }
      ]
    } as any;

    const html = renderHtml(state);
    const htmlCounts = [...html.matchAll(/<tr>\s*<td>home<\/td>[\s\S]*?<td>(\d+)<\/td>\s*<\/tr>/g)].map(
      (m) => m[1]
    );
    expect(htmlCounts).toEqual(['1', '1', '1', '1']);

    const md = renderMarkdown(state);
    const mdRows = md.split('\n').filter((line) => line.startsWith('| home |'));
    expect(mdRows).toHaveLength(2);
    expect(mdRows.every((line) => line.trim().endsWith('| 1 |'))).toBe(true);
  });

  it('Markdown has table of contents and sections', () => {
    const md = renderMarkdown(stateWithFinding);
    expect(md).toContain('## Table of contents');
    expect(md).toContain('## Findings');
    expect(md).toContain('## Pages');
    expect(md).toContain('## Retest');
  });
});