import fs from 'node:fs';
import path from 'node:path';
import type { Finding, HistoryEntry, SessionState } from '../types/domain.js';
import { validateState } from './schema.js';

export function sessionDir(sessionId: string, root = process.cwd()): string {
  return path.join(root, 'output_uiux', 'sessions', sessionId);
}

export function statePath(sessionId: string, root = process.cwd()): string {
  return path.join(sessionDir(sessionId, root), 'state.json');
}

export function saveState(state: SessionState, root = process.cwd()): string {
  validateState(state);
  const dir = sessionDir(state.session.id, root);
  fs.mkdirSync(dir, { recursive: true });
  const target = statePath(state.session.id, root);
  const tmp = target + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, target);
  return target;
}

export function loadState(sessionId: string, root = process.cwd()): SessionState {
  const raw = fs.readFileSync(statePath(sessionId, root), 'utf8');
  return validateState(JSON.parse(raw));
}

export function appendHistory(
  state: SessionState,
  findingId: string,
  entry: HistoryEntry
): SessionState {
  const finding = state.findings.find((f) => f.id === findingId);
  if (!finding) throw new Error(`Finding not found: ${findingId}`);
  finding.history.push(entry);
  finding.status = entry.to;
  finding.updatedAt = entry.at;
  state.session.updatedAt = entry.at;
  return state;
}

export function upsertFindings(state: SessionState, incoming: Finding[]): SessionState {
  const map = new Map(state.findings.map((f) => [f.id, f]));
  for (const f of incoming) map.set(f.id, f);
  state.findings = Array.from(map.values());
  return state;
}