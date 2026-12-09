import path from 'node:path';
import fs from 'node:fs';
import { loadState, sessionDir } from '../../report/state-store.js';
import { renderHtml } from '../../report/render-html.js';

/**
 * Local share only: prints report path + tunnel instructions.
 * MUST NOT spawn a tunnel or call external services (FR-013).
 */
export async function shareCommand(opts: Record<string, any>): Promise<number> {
  const outputRoot = opts.outputDir ?? process.cwd();
  const state = loadState(opts.session, outputRoot);
  const dir = sessionDir(state.session.id, outputRoot);
  const htmlPath = path.join(dir, 'report.html');
  if (!fs.existsSync(htmlPath)) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(htmlPath, renderHtml(state), 'utf8');
  }
  console.log('Report ready to share (local only):');
  console.log(htmlPath);
  console.log('');
  console.log('To share with dev, serve this folder through your team tunnel, e.g.:');
  console.log(`  npx localtunnel --port <port>   # after serving ${dir}`);
  console.log('  # or Golive / ngrok per team convention');
  console.log('No external service was called by this command.');
  return 0;
}