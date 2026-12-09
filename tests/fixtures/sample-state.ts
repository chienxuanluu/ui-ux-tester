import type { SessionState } from '../../src/types/domain.js';

export const validState: SessionState = {
  schemaVersion: '1',
  session: {
    id: 'test-session',
    createdAt: '2026-12-09T00:00:00.000Z',
    updatedAt: '2026-12-09T00:00:00.000Z',
    language: 'en',
    designSource: { kind: 'none' },
    previewSource: { kind: 'url', url: 'http://127.0.0.1/home' },
    pages: [],
    status: 'created'
  },
  findings: [],
  retestRounds: [],
  report: {
    sessionId: 'test-session',
    language: 'en',
    generatedAt: '2026-12-09T00:00:00.000Z',
    phaseCoverage: { phase1: [], phase2Status: 'not_run' },
    formats: {}
  }
};

export const validFinding = {
  id: 'F-home-typography-body-size-1a2b3c4d',
  sessionId: 'test-session',
  pageId: 'home',
  checkId: 'typography.body-size',
  category: 'advisory',
  title: 'Body font size below recommended minimum',
  location: { viewport: { width: 1440, height: 900, name: 'desktop' } },
  expected: '>=16px',
  actual: '12px',
  evidence: [
    {
      type: 'computed',
      content: { fontSize: '12px' },
      capturedAt: '2026-12-09T00:00:00.000Z',
      source: 'playwright'
    }
  ],
  standardRef: 'catalogue:typography.body-size',
  severity: 'minor',
  status: 'open',
  history: [
    {
      at: '2026-12-09T00:00:00.000Z',
      actor: 'runner',
      from: 'open',
      to: 'open'
    }
  ],
  createdAt: '2026-12-09T00:00:00.000Z',
  updatedAt: '2026-12-09T00:00:00.000Z'
};

export const stateWithFinding: SessionState = {
  ...validState,
  findings: [validFinding as any]
};

export const invalidFindingMissingEvidence = {
  ...validFinding,
  evidence: []
};