import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import type { Evidence, EvidenceType, Viewport } from '../types/domain.js';

export function makeEvidence(
  type: EvidenceType,
  content: unknown,
  opts: { viewport?: Viewport; source?: string; path?: string; state?: Record<string, unknown> } = {}
): Evidence {
  return {
    type,
    content,
    capturedAt: new Date().toISOString(),
    viewport: opts.viewport,
    source: opts.source ?? 'playwright',
    path: opts.path,
    state: opts.state
  };
}

/** Capture a screenshot into the session evidence folder and return an Evidence record. */
export async function captureScreenshot(
  page: Page,
  filePath: string,
  viewport?: Viewport
): Promise<Evidence> {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  await page.screenshot({ path: filePath, fullPage: false });
  return makeEvidence('screenshot', { file: path.basename(filePath) }, { viewport, path: filePath });
}