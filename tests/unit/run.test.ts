import { describe, it, expect } from 'vitest';
import { buildPageTasks } from '../../src/cli/commands/run.js';
import { DEFAULT_VIEWPORTS } from '../../src/config/session-config.js';

const desktop = DEFAULT_VIEWPORTS[0];

describe('buildPageTasks dedupe', () => {
  it('keeps alias paths as separate tasks (distinct URLs), collapsing only at state level', () => {
    const tasks = buildPageTasks(['/', '/home'], [desktop], 'http://127.0.0.1:9292');
    expect(tasks.length).toBe(2);
    expect(new Set(tasks.map((t) => t.pageId)).size).toBe(1);
  });

  it('produces one task per distinct page', () => {
    const tasks = buildPageTasks(['/', '/collections/all'], [desktop], 'http://127.0.0.1:9292');
    expect(tasks.map((t) => t.pageId)).toEqual(['home', 'collections-all']);
  });

  it('keeps separate tasks per viewport', () => {
    const tasks = buildPageTasks(['/'], DEFAULT_VIEWPORTS, 'http://127.0.0.1:9292');
    expect(tasks.length).toBe(2);
    expect(new Set(tasks.map((t) => t.viewport.name)).size).toBe(2);
  });

  it('dedupes exact duplicate paths', () => {
    const tasks = buildPageTasks(['/', '/'], [desktop], 'http://127.0.0.1:9292');
    expect(tasks.length).toBe(1);
  });
});
