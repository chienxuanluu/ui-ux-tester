import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020Module from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';

const Ajv2020: any = (Ajv2020Module as any).default ?? Ajv2020Module;
const addFormats: any = (addFormatsModule as any).default ?? addFormatsModule;
import { z } from 'zod';
import type { SessionState } from '../types/domain.js';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const viewportSchema = z.object({
  width: z.number().int().min(320),
  height: z.number().int().min(320),
  dpr: z.number().min(1).optional(),
  name: z.enum(['desktop', 'mobile', 'custom'])
});

const evidenceSchema = z.object({
  type: z.enum(['screenshot', 'dom', 'computed', 'axe', 'manual']),
  path: z.string().optional(),
  content: z.unknown().optional(),
  capturedAt: z.string(),
  viewport: viewportSchema.optional(),
  state: z.record(z.unknown()).optional(),
  source: z.string().optional()
});

const findingStatus = z.enum(['open', 'fixed', 'in_retest', 'qa_done', 'qa_rejected']);

const historySchema = z.object({
  at: z.string(),
  actor: z.enum(['agent', 'runner', 'tester']),
  from: findingStatus,
  to: findingStatus,
  reason: z.string().optional(),
  evidence: z.array(evidenceSchema).optional(),
  retestRoundId: z.string().optional()
});

const findingSchema = z.object({
  id: z.string().regex(/^F-[a-z0-9-]+-[a-z0-9.-]+-[a-f0-9]{8}$/),
  sessionId: z.string(),
  pageId: z.string(),
  checkId: z.string(),
  category: z.enum([
    'typography',
    'spacing',
    'dom-w3c',
    'a11y',
    'actions',
    'perfect-pixel',
    'advisory'
  ]),
  title: z.string(),
  description: z.string().optional(),
  location: z.object({
    selector: z.string().optional(),
    componentKey: z.string().optional(),
    viewport: viewportSchema,
    state: z.record(z.unknown()).optional(),
    url: z.string().optional()
  }),
  reproductionSteps: z.array(z.string()).optional(),
  expected: z.unknown(),
  actual: z.unknown(),
  evidence: z.array(evidenceSchema).min(1),
  standardRef: z.string().min(1),
  severity: z.enum(['blocker', 'major', 'minor']),
  status: findingStatus,
  history: z.array(historySchema).min(1),
  createdAt: z.string(),
  updatedAt: z.string()
});

const stateSchema = z.object({
  schemaVersion: z.literal('1'),
  session: z.object({
    id: z.string().min(1),
    createdAt: z.string(),
    updatedAt: z.string(),
    language: z.enum(['vi', 'en']),
    designSource: z.object({
      kind: z.enum(['figma', 'screenshot', 'manual', 'none']),
      ref: z.string().optional(),
      fallbackUsed: z.boolean().optional()
    }),
    previewSource: z.object({
      kind: z.enum(['url', 'environment']),
      url: z.string().optional(),
      environment: z.string().optional(),
      localUrl: z.string().optional()
    }),
    environment: z.record(z.unknown()).optional(),
    actionPlan: z
      .object({ path: z.string(), actionCount: z.number().int().min(0) })
      .optional(),
    pages: z.array(z.unknown()),
    concurrency: z.record(z.unknown()).optional(),
    status: z.enum(['created', 'running', 'completed', 'failed']),
    tools: z.record(z.unknown()).optional()
  }),
  findings: z.array(findingSchema),
  retestRounds: z.array(z.unknown()).optional(),
  report: z.object({
    sessionId: z.string(),
    language: z.enum(['vi', 'en']),
    summary: z.record(z.unknown()).optional(),
    phaseCoverage: z.object({
      phase1: z.array(z.enum(['typography', 'spacing', 'dom-w3c', 'a11y', 'actions'])),
      phase2Status: z.enum(['not_run', 'partial', 'ran'])
    }),
    generatedAt: z.string(),
    formats: z.record(z.unknown()),
    share: z.record(z.unknown()).optional()
  })
});

export function validateState(state: unknown): SessionState {
  return stateSchema.parse(state) as SessionState;
}

let ajvValidator: any = null;

function getContractValidator() {
  if (ajvValidator) return ajvValidator;
  const schemaPath = path.join(
    pluginRoot,
    'specs',
    '001-shopify-theme-ui-qa',
    'contracts',
    'report.schema.json'
  );
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  ajvValidator = ajv.compile(schema);
  return ajvValidator;
}

export function validateStateContract(state: unknown): { valid: boolean; errors?: unknown } {
  const validate = getContractValidator();
  const valid = validate(state);
  return { valid: Boolean(valid), errors: validate.errors ?? undefined };
}