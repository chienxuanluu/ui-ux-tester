import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateStateContract, validateState } from '../../src/report/schema.js';
import {
  validState,
  stateWithFinding,
  invalidFindingMissingEvidence
} from '../fixtures/sample-state.js';

describe('report/state schema', () => {
  it('resolves the JSON contract from the plugin root, not the target cwd', () => {
    const previous = process.cwd();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-cwd-'));
    try {
      process.chdir(dir);
      expect(validateStateContract(validState).valid).toBe(true);
    } finally {
      process.chdir(previous);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('validates a minimal state against the JSON contract', () => {
    const result = validateStateContract(validState);
    expect(result.valid).toBe(true);
  });

  it('validates a state with a finding against the JSON contract', () => {
    const result = validateStateContract(stateWithFinding);
    expect(result.valid).toBe(true);
  });

  it('rejects a finding without evidence (minItems 1)', () => {
    const bad = { ...stateWithFinding, findings: [invalidFindingMissingEvidence] };
    const result = validateStateContract(bad);
    expect(result.valid).toBe(false);
  });

  it('runtime zod validation accepts valid state', () => {
    expect(() => validateState(validState)).not.toThrow();
  });

  it('runtime zod validation rejects missing standardRef', () => {
    const bad = {
      ...stateWithFinding,
      findings: [{ ...stateWithFinding.findings[0], standardRef: '' }]
    };
    expect(() => validateState(bad as any)).toThrow();
  });
});