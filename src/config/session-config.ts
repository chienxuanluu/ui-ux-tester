import { z } from 'zod';
import type { CheckGroup, Language, Viewport } from '../types/domain.js';

export const DEFAULT_VIEWPORTS: Viewport[] = [
  { width: 1440, height: 900, name: 'desktop' },
  { width: 390, height: 844, name: 'mobile' }
];

export const DEFAULT_GROUPS: CheckGroup[] = ['typography', 'spacing', 'dom-w3c', 'a11y'];

const configSchema = z.object({
  sessionId: z.string().optional(),
  previewUrl: z.string().optional(),
  environment: z.string().optional(),
  pages: z.array(z.string()).min(1),
  groups: z.array(z.enum(['typography', 'spacing', 'dom-w3c', 'a11y', 'actions', 'perfect-pixel'])).default(DEFAULT_GROUPS),
  viewports: z.array(z.enum(['desktop', 'mobile', 'custom'])).default(['desktop']),
  language: z.enum(['vi', 'en']).default('en'),
  figmaRef: z.string().optional(),
  designContext: z.string().optional(),
  noDesign: z.boolean().default(false),
  maxPages: z.number().int().min(1).max(8).default(3),
  maxGroupsPerPage: z.number().int().min(1).max(4).default(2),
  maxContexts: z.number().int().min(1).max(12).default(6),
  timeoutMs: z.number().int().min(1000).default(600000)
});

export type SessionConfig = z.infer<typeof configSchema>;

export function parseConfig(input: unknown): SessionConfig {
  const cfg = configSchema.parse(input);
  if (!cfg.previewUrl && !cfg.environment) {
    throw new Error('Missing input: provide --preview-url or --environment');
  }
  return cfg;
}

export function resolveViewports(names: string[]): Viewport[] {
  return names.map((n) => DEFAULT_VIEWPORTS.find((v) => v.name === n) ?? DEFAULT_VIEWPORTS[0]);
}

export function languageOrDefault(lang?: string): Language {
  return lang === 'vi' ? 'vi' : 'en';
}