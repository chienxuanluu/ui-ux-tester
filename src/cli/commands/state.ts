import { loadState } from '../../report/state-store.js';
import { validateStateContract } from '../../report/schema.js';

export async function stateCommand(opts: Record<string, any>): Promise<number> {
  const outputRoot = opts.outputDir ?? process.cwd();
  let state;
  try {
    state = loadState(opts.session, outputRoot);
  } catch (err) {
    // --validate exists to diagnose a broken state; report it instead of crashing.
    if (opts.validate) {
      console.error('State INVALID:', (err as Error).message);
      return 1;
    }
    throw err;
  }
  if (opts.validate) {
    const result = validateStateContract(state);
    if (!result.valid) {
      console.error('State INVALID:', JSON.stringify(result.errors, null, 2));
      return 1;
    }
    console.log('State valid against contracts/report.schema.json');
    return 0;
  }
  console.log(JSON.stringify(state.session, null, 2));
  console.log(`Findings: ${state.findings.length}`);
  return 0;
}