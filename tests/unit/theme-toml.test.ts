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

  it('prefers storefront_password over the CLI password', () => {
    const storefrontFile = path.join(dir, 'shopify.theme.storefront.toml');
    fs.writeFileSync(
      storefrontFile,
      '[environments.qa]\nstore = "s.myshopify.com"\npassword = "cli-token"\nstorefront_password = "store-pass"\n',
      'utf8'
    );
    expect(readStorePassword('qa', storefrontFile)).toBe('store-pass');
  });

  it('uses SHOPIFY_STOREFRONT_PASSWORD when set', () => {
    const previous = process.env.SHOPIFY_STOREFRONT_PASSWORD;
    process.env.SHOPIFY_STOREFRONT_PASSWORD = 'env-pass';
    try {
      expect(readStorePassword('qa', file)).toBe('env-pass');
    } finally {
      if (previous === undefined) delete process.env.SHOPIFY_STOREFRONT_PASSWORD;
      else process.env.SHOPIFY_STOREFRONT_PASSWORD = previous;
    }
  });

  it('returns undefined when no environment is selected', () => {
    expect(readStorePassword(undefined, file)).toBeUndefined();
  });

  it('returns undefined when the file or environment is missing', () => {
    expect(readStorePassword('qa', '/nonexistent/shopify.theme.toml')).toBeUndefined();
    expect(readStorePassword('nope', file)).toBeUndefined();
  });
});