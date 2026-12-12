export type Language = 'vi' | 'en';
export type Severity = 'blocker' | 'major' | 'minor';
export type FindingStatus = 'open' | 'fixed' | 'in_retest' | 'qa_done' | 'qa_rejected';
export type SessionStatus = 'created' | 'running' | 'completed' | 'failed';
export type PageStatus = 'pending' | 'running' | 'completed' | 'failed';
export type CheckStatus = 'pass' | 'fail' | 'unknown' | 'not_run';
export type EvidenceType = 'screenshot' | 'dom' | 'computed' | 'axe' | 'manual';
export type CheckGroup =
  | 'typography'
  | 'spacing'
  | 'dom-w3c'
  | 'a11y'
  | 'actions'
  | 'perfect-pixel';
export type CheckMethod =
  | 'computed-style'
  | 'bounding-box'
  | 'html-validate'
  | 'axe'
  | 'interaction'
  | 'screenshot-diff'
  | 'manual';

export interface Viewport {
  width: number;
  height: number;
  dpr?: number;
  name: 'desktop' | 'mobile' | 'custom';
}

export interface Evidence {
  type: EvidenceType;
  path?: string;
  content?: unknown;
  capturedAt: string;
  viewport?: Viewport;
  state?: Record<string, unknown>;
  source?: string;
}

export interface HistoryEntry {
  at: string;
  actor: 'agent' | 'runner' | 'tester';
  from: FindingStatus;
  to: FindingStatus;
  reason?: string;
  evidence?: Evidence[];
  retestRoundId?: string;
}

export interface CheckResult {
  id: string;
  checkId: string;
  pageId: string;
  status: CheckStatus;
  title?: string;
  expected?: unknown;
  actual?: unknown;
  evidence?: Evidence[];
  standardRef: string;
  severity?: Severity;
  findingId?: string;
}

export interface FindingLocation {
  selector?: string;
  componentKey?: string;
  viewport: Viewport;
  state?: Record<string, unknown>;
  url?: string;
}

export interface Finding {
  id: string;
  sessionId: string;
  pageId: string;
  checkId: string;
  category: CheckGroup | 'advisory';
  title: string;
  description?: string;
  location: FindingLocation;
  reproductionSteps?: string[];
  expected: unknown;
  actual: unknown;
  evidence: Evidence[];
  standardRef: string;
  severity: Severity;
  status: FindingStatus;
  history: HistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Page {
  id: string;
  url: string;
  viewport: Viewport;
  state?: Record<string, unknown>;
  status: PageStatus;
  startedAt?: string;
  completedAt?: string;
  checkResults?: CheckResult[];
}

export interface DesignSource {
  kind: 'figma' | 'screenshot' | 'manual' | 'none';
  ref?: string;
  fallbackUsed?: boolean;
}

export interface PreviewSource {
  kind: 'url' | 'environment';
  url?: string;
  environment?: string;
  localUrl?: string;
}

export interface Concurrency {
  maxPages?: number;
  maxGroupsPerPage?: number;
  maxContexts?: number;
}

export interface Session {
  id: string;
  createdAt: string;
  updatedAt: string;
  language: Language;
  designSource: DesignSource;
  previewSource: PreviewSource;
  environment?: Record<string, unknown>;
  actionPlan?: { path: string; actionCount: number };
  pages: Page[];
  concurrency?: Concurrency;
  status: SessionStatus;
  tools?: Record<string, unknown>;
}

export interface RetestResult {
  findingId: string;
  verdict: 'qa_done' | 'qa_rejected';
  evidence: Evidence[];
  reason?: string;
}

export interface RetestRound {
  id: string;
  sessionId: string;
  findingIds: string[];
  startedAt: string;
  completedAt?: string;
  results: RetestResult[];
}

export interface PhaseCoverage {
  phase1: CheckGroup[];
  phase2Status: 'not_run' | 'partial' | 'ran';
}

export interface Report {
  sessionId: string;
  language: Language;
  summary?: Record<string, unknown>;
  phaseCoverage: PhaseCoverage;
  generatedAt: string;
  formats: { json?: string; html?: string; markdown?: string };
  share?: { path?: string; instructions?: string };
}

export interface SessionState {
  schemaVersion: '1';
  session: Session;
  findings: Finding[];
  retestRounds?: RetestRound[];
  report: Report;
}

export interface CheckDefinition {
  id: string;
  group: CheckGroup;
  phase: 1 | 2;
  title: string;
  standard: string;
  standard_url: string;
  severity: Severity;
  method: CheckMethod;
  evidence_type: EvidenceType[];
  applicability: {
    selector?: string;
    scope?: string;
    viewport?: string[];
    state?: Record<string, unknown>;
  };
  advisory?: boolean;
  expected?: unknown;
  tolerance?: Record<string, unknown>;
  notes?: string;
}

export interface Catalogue {
  version: string;
  rules: CheckDefinition[];
}