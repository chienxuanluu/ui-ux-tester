import type { Page, SessionState, SessionStatus, CheckResult, Finding } from '../types/domain.js';
import type { SessionConfig } from '../config/session-config.js';

export function createSessionState(config: SessionConfig, previewUrl: string): SessionState {
  const now = new Date().toISOString();
  const id = config.sessionId ?? `session-${Date.now()}`;
  return {
    schemaVersion: '1',
    session: {
      id,
      createdAt: now,
      updatedAt: now,
      language: config.language,
      designSource: config.figmaRef ? { kind: 'figma', ref: config.figmaRef } : { kind: 'none' },
      previewSource: config.environment
        ? { kind: 'environment', environment: config.environment, localUrl: previewUrl }
        : { kind: 'url', url: previewUrl },
      pages: [],
      concurrency: {
        maxPages: config.maxPages,
        maxGroupsPerPage: config.maxGroupsPerPage,
        maxContexts: config.maxContexts
      },
      status: 'created',
      tools: { node: process.version }
    },
    findings: [],
    retestRounds: [],
    report: {
      sessionId: id,
      language: config.language,
      generatedAt: now,
      phaseCoverage: { phase1: ['typography', 'spacing', 'dom-w3c', 'a11y'], phase2Status: 'not_run' },
      formats: {}
    }
  };
}

export function setSessionStatus(state: SessionState, status: SessionStatus): void {
  state.session.status = status;
  state.session.updatedAt = new Date().toISOString();
}

export function addPageResult(
  state: SessionState,
  page: Page,
  results: CheckResult[],
  findings: Finding[]
): void {
  page.checkResults = results;
  const index = state.session.pages.findIndex(
    (p) => p.id === page.id && p.viewport.name === page.viewport.name
  );
  if (index >= 0) state.session.pages[index] = page;
  else state.session.pages.push(page);
  const map = new Map(state.findings.map((f) => [f.id, f]));
  for (const f of findings) map.set(f.id, f);
  state.findings = Array.from(map.values());
  state.session.updatedAt = new Date().toISOString();
}