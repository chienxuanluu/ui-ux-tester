import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readStorePassword } from '../../src/config/theme-toml.js';

describe('readStorePassword', () => {
  let dir: string;
  let file: string;

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-toml-'));
    file = path.join(dir, 'shopify.theme.toml');
    fs.writeFileSync(
      file,
      '[environments.qa]\nstore = "s.myshopify.com"\npassword = "secret"\n',
      'utf8'
    );
  });

  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('returns the environment password', () => {
    expect(readStorePassword('qa', file)).toBe('secret');
  });

  it('returns undefined when no environment is selected', () => {
    expect(readStorePassword(undefined, file)).toBeUndefined();
  });

  it('returns undefined when the file or environment is missing', () => {
    expect(readStorePassword('qa', '/nonexistent/shopify.theme.toml')).toBeUndefined();
    expect(readStorePassword('nope', file)).toBeUndefined();
  });
});