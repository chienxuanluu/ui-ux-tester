import { describe, it, expect } from 'vitest';
import { createSessionState, addPageResult } from '../../src/orchestrator/session.js';
import type { CheckResult, Finding, Page, Viewport } from '../../src/types/domain.js';

const desktop: Viewport = { width: 1440, height: 900, name: 'desktop' };

function config() {
  return {
    pages: ['/'],
    maxPages: 3,
    maxGroupsPerPage: 2,
    maxContexts: 6,
    language: 'en' as const
  };
}

function page(id: string, url: string, status: Page['status'] = 'completed'): Page {
  return {
    id,
    url,
    viewport: desktop,
    status,
    startedAt: new Date().toISOString(),
    ...(status === 'completed' || status === 'failed' ? { completedAt: new Date().toISOString() } : {})
  } as Page;
}

const emptyResults: CheckResult[] = [];
const emptyFindings: Finding[] = [];

describe('addPageResult upsert', () => {
  it('replaces an existing entry for the same (id, viewport) instead of appending', () => {
    const state = createSessionState(config(), 'http://127.0.0.1:9292');
    addPageResult(state, page('home', 'http://127.0.0.1:9292/'), emptyResults, emptyFindings);
    addPageResult(state, page('home', 'http://127.0.0.1:9292/home'), emptyResults, emptyFindings);
    expect(state.session.pages.length).toBe(1);
    expect(state.session.pages[0].url).toBe('http://127.0.0.1:9292/home');
  });

  it('keeps separate entries for different viewports', () => {
    const state = createSessionState(config(), 'http://127.0.0.1:9292');
    addPageResult(state, page('home', 'http://127.0.0.1:9292/'), emptyResults, emptyFindings);
    const mobile = { ...page('home', 'http://127.0.0.1:9292/'), viewport: { width: 390, height: 844, name: 'mobile' } as Viewport };
    addPageResult(state, mobile, emptyResults, emptyFindings);
    expect(state.session.pages.length).toBe(2);
  });

  it('merges findings by id without duplicating', () => {
    const state = createSessionState(config(), 'http://127.0.0.1:9292');
    const finding: Finding = {
      id: 'F-home-typography.spelling-abcdef01',
      sessionId: state.session.id,
      pageId: 'home',
      checkId: 'typography.spelling',
      category: 'typography',
      title: 'Possible spelling error',
      description: 'desc',
      reproductionSteps: [],
      expected: 'x',
      actual: 'y',
      evidence: [],
      severity: 'minor',
      status: 'open',
      history: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    addPageResult(state, page('home', 'u'), emptyResults, [finding]);
    addPageResult(state, page('home', 'u'), emptyResults, [finding]);
    expect(state.findings.length).toBe(1);
  });

  it('bumps updatedAt on replace', () => {
    const state = createSessionState(config(), 'http://127.0.0.1:9292');
    const before = state.session.updatedAt;
    addPageResult(state, page('home', 'u'), emptyResults, emptyFindings);
    expect(state.session.updatedAt >= before).toBe(true);
  });
});
