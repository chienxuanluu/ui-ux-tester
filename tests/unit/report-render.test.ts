import { describe, it, expect } from 'vitest';
import { renderHtml } from '../../src/report/render-html.js';
import { renderMarkdown } from '../../src/report/render-md.js';
import { stateWithFinding } from '../fixtures/sample-state.js';

describe('report rendering', () => {
  it('HTML has navigation tabs, summary cards, filters and finding details', () => {
    const html = renderHtml(stateWithFinding);
    expect(html).toContain('data-tab="overview"');
    expect(html).toContain('data-tab="findings"');
    expect(html).toContain('data-tab="pages"');
    expect(html).toContain('data-tab="retest"');
    expect(html).toContain('id="search"');
    expect(html).toContain('class="finding"');
    expect(html).toContain('aria-expanded');
    expect(html).toContain('data-theme');
  });

  it('Markdown has table of contents and sections', () => {
    const md = renderMarkdown(stateWithFinding);
    expect(md).toContain('## Table of contents');
    expect(md).toContain('## Findings');
    expect(md).toContain('## Pages');
    expect(md).toContain('## Retest');
  });
});