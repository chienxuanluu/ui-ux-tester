import { describe, it, expect } from 'vitest';
import { transition } from '../../src/report/state-machine.js';
import { validFinding } from '../fixtures/sample-state.js';
import type { Finding } from '../../src/types/domain.js';

const clone = (): Finding => JSON.parse(JSON.stringify(validFinding));
const evidence = [{ type: 'computed' as const, content: {}, capturedAt: new Date().toISOString() }];

describe('finding state machine', () => {
  it('allows open → fixed → in_retest → qa_done with evidence', () => {
    const f = clone();
    transition(f, 'fixed', 'tester', { reason: 'dev fix' });
    transition(f, 'in_retest', 'runner');
    transition(f, 'qa_done', 'runner', { evidence });
    expect(f.status).toBe('qa_done');
    expect(f.history.length).toBe(4);
  });

  it('qa_rejected requires reason and evidence', () => {
    const f = clone();
    transition(f, 'fixed', 'tester');
    transition(f, 'in_retest', 'runner');
    expect(() => transition(f, 'qa_rejected', 'runner')).toThrow();
    transition(f, 'qa_rejected', 'runner', { reason: 'still broken', evidence });
    expect(f.status).toBe('qa_rejected');
  });

  it('tester cannot finalize QA verdicts', () => {
    const f = clone();
    transition(f, 'fixed', 'tester');
    transition(f, 'in_retest', 'runner');
    expect(() => transition(f, 'qa_done', 'tester', { evidence })).toThrow();
  });

  it('rejects invalid transitions', () => {
    const f = clone();
    expect(() => transition(f, 'qa_done', 'runner', { evidence })).toThrow();
  });
});