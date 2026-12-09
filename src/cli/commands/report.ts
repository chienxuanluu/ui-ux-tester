import fs from 'node:fs';
import path from 'node:path';
import { loadState, sessionDir } from '../../report/state-store.js';
import { renderHtml } from '../../report/render-html.js';
import { renderMarkdown } from '../../report/render-md.js';

export async function reportCommand(opts: Record<string, any>): Promise<number> {
  const outputRoot = opts.outputDir ?? process.cwd();
  const state = loadState(opts.session, outputRoot);
  if (opts.language) state.report.language = opts.language;
  const format = opts.format ?? 'html';
  const dir = sessionDir(state.session.id, outputRoot);
  fs.mkdirSync(dir, { recursive: true });

  if (format === 'json') {
    console.log(JSON.stringify(state, null, 2));
    return 0;
  }
  if (format === 'markdown') {
    const out = path.join(dir, 'report.md');
    fs.writeFileSync(out, renderMarkdown(state), 'utf8');
    console.log(out);
    return 0;
  }
  const out = path.join(dir, 'report.html');
  fs.writeFileSync(out, renderHtml(state), 'utf8');
  console.log(out);
  return 0;
}