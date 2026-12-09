import { describe, it, expect } from 'vitest';
import { validateStateContract, validateState } from '../../src/report/schema.js';
import {
  validState,
  stateWithFinding,
  invalidFindingMissingEvidence
} from '../fixtures/sample-state.js';

describe('report/state schema', () => {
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