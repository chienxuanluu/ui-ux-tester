import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  parseActionPlan,
  loadActionPlan,
  normalizePath,
  assertPlanPages
} from '../../src/config/action-plan.js';

const base = {
  version: 1 as const,
  actions: [
    {
      id: 'quickview',
      page: '/actions',
      trigger: '[data-quickview]',
      expect: { visible: '#quickview-modal' }
    }
  ]
};

describe('action plan validation', () => {
  it('accepts a minimal plan and applies click/label defaults', () => {
    const plan = parseActionPlan(base);
    expect(plan.actions[0].interaction).toBe('click');
    expect(plan.actions[0].expect.timeoutMs).toBe(3000);
    expect(plan.actions[0].focusReturn).toBe(false);
  });

  it('rejects a version other than 1', () => {
    expect(() => parseActionPlan({ ...base, version: 2 })).toThrow(/version/i);
  });

  it('rejects duplicate ids', () => {
    const plan = {
      version: 1,
      actions: [base.actions[0], { ...base.actions[0] }]
    };
    expect(() => parseActionPlan(plan)).toThrow(/duplicate/i);
  });

  it('rejects ids outside kebab-case', () => {
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [{ ...base.actions[0], id: 'Quick View' }]
      })
    ).toThrow(/id/i);
  });

  it('rejects unknown keys', () => {
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [{ ...base.actions[0], expects: { visible: '#x' } }]
      })
    ).toThrow(/unrecognized|unknown/i);
  });

  it('requires exactly one expectation kind', () => {
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [{ id: 'a', page: '/x', trigger: 'b', expect: {} }]
      })
    ).toThrow(/expectation/i);
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [
          { id: 'a', page: '/x', trigger: 'b', expect: { visible: '#a', hidden: '#b' } }
        ]
      })
    ).toThrow(/expectation/i);
  });

  it('requires option for select and forbids it for click', () => {
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [
          { id: 'v', page: '/x', trigger: 'select', interaction: 'select', expect: { visible: '#p' } }
        ]
      })
    ).toThrow(/option/i);
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [
          {
            id: 'v',
            page: '/x',
            trigger: 'button',
            interaction: 'click',
            option: 'M',
            expect: { visible: '#p' }
          }
        ]
      })
    ).toThrow(/option/i);
  });

  it('allows by only with select and defaults it to label', () => {
    const plan = parseActionPlan({
      version: 1,
      actions: [
        {
          id: 'v',
          page: '/x',
          trigger: 'select',
          interaction: 'select',
          option: 'M',
          expect: { text: { selector: '[data-price]', matches: '\\$' } }
        }
      ]
    });
    expect(plan.actions[0].by).toBe('label');

    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [
          {
            id: 'v',
            page: '/x',
            trigger: 'button',
            by: 'value',
            expect: { visible: '#p' }
          }
        ]
      })
    ).toThrow(/by/i);
  });

  it('requires close when focusReturn is true', () => {
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [{ ...base.actions[0], focusReturn: true }]
      })
    ).toThrow(/close/i);
  });

  it('rejects an invalid text regex', () => {
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [
          {
            id: 'v',
            page: '/x',
            trigger: 'button',
            expect: { text: { selector: '#p', matches: '([' } }
          }
        ]
      })
    ).toThrow(/regex|matches/i);
  });

  it('bounds timeoutMs to 200–30000', () => {
    for (const timeoutMs of [100, 40000]) {
      expect(() =>
        parseActionPlan({
          version: 1,
          actions: [
            { ...base.actions[0], expect: { ...base.actions[0].expect, timeoutMs } }
          ]
        })
      ).toThrow(/timeout/i);
    }
  });

  it('requires close to have exactly one of key or click', () => {
    expect(() =>
      parseActionPlan({
        version: 1,
        actions: [{ ...base.actions[0], close: {} }]
      })
    ).toThrow(/close/i);
  });
});

describe('page paths', () => {
  it('normalizes slashes', () => {
    expect(normalizePath('/a/')).toBe('/a');
    expect(normalizePath('a')).toBe('/a');
    expect(normalizePath('/')).toBe('/');
  });

  it('rejects plan pages that are not configured', () => {
    const plan = parseActionPlan(base);
    expect(() => assertPlanPages(plan, ['/actions'])).not.toThrow();
    expect(() => assertPlanPages(plan, ['/other'])).toThrow(/\/actions/);
  });

  it('matches a trailing-slash configured page', () => {
    const plan = parseActionPlan(base);
    expect(() => assertPlanPages(plan, ['/actions/'])).not.toThrow();
  });
});

describe('loading from disk', () => {
  it('reports a helpful message for malformed JSON', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-plan-'));
    const file = path.join(dir, 'plan.json');
    fs.writeFileSync(file, '{ nope', 'utf8');
    try {
      expect(() => loadActionPlan(file)).toThrow(/action plan/i);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('loads a valid plan from disk', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-plan-'));
    const file = path.join(dir, 'plan.json');
    fs.writeFileSync(file, JSON.stringify(base), 'utf8');
    try {
      expect(loadActionPlan(file).actions).toHaveLength(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});