import { describe, it, expect } from 'vitest';
import { runCommand } from '../../src/cli/commands/run.js';

describe('CLI design gate (FR-002)', () => {
  it('returns exit 2 and asks for design source when none is provided', async () => {
    const code = await runCommand({ previewUrl: 'http://127.0.0.1:9999', pages: ['home'] });
    expect(code).toBe(2);
  });
});