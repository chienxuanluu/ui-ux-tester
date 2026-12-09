import { describe, it, expect } from 'vitest';
import { redactEnvironment } from '../../src/config/theme-toml.js';

describe('no secrets in output', () => {
  it('redacts password from environment metadata', () => {
    const env = { store: 'test.myshopify.com', password: 'super-secret', theme: '123' };
    const redacted = redactEnvironment(env);
    const serialized = JSON.stringify(redacted);
    expect(serialized).not.toContain('super-secret');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.store).toBe('test.myshopify.com');
  });
});