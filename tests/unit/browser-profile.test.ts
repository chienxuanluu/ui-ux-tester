import { describe, it, expect } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import { resolveProfile } from '../../src/browser/profile.js';

describe('Chrome profile resolution', () => {
  it('resolves a named profile under the default Chrome user data dir', () => {
    const result = resolveProfile('Profile 1', 'chrome');
    expect(result.profileDirectory).toBe('Profile 1');
    // Default Chrome data dir differs per platform.
    const marker =
      process.platform === 'darwin'
        ? path.join('Google', 'Chrome')
        : process.platform === 'win32'
          ? path.join('Google', 'Chrome', 'User Data')
          : path.join('.config', 'google-chrome');
    expect(result.userDataDir).toContain(marker);
  });

  it('treats an absolute profile path as parent + profile directory', () => {
    const result = resolveProfile('/tmp/Chrome/Profile 2', 'chrome');
    expect(result.userDataDir).toBe('/tmp/Chrome');
    expect(result.profileDirectory).toBe('Profile 2');
  });

  it('treats a dedicated directory as userDataDir', () => {
    const result = resolveProfile('~/.uiux-tester/chrome-profile', 'chrome');
    expect(result.userDataDir).toBe(path.join(os.homedir(), '.uiux-tester/chrome-profile'));
    expect(result.profileDirectory).toBeUndefined();
  });
});