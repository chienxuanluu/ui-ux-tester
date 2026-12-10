import { describe, it, expect } from 'vitest';
import { resolveBrowserChannel } from '../../src/cli/browser-flags.js';

describe('CLI browser flags', () => {
  it('uses --browser when provided', () => {
    expect(resolveBrowserChannel({ browser: 'chromium' })).toBe('chromium');
  });

  it('keeps --channel as an alias', () => {
    expect(resolveBrowserChannel({ channel: 'chrome' })).toBe('chrome');
  });

  it('lets --browser win over --channel', () => {
    expect(resolveBrowserChannel({ browser: 'chromium', channel: 'chrome' })).toBe('chromium');
  });

  it('implies Chrome when only --profile is given', () => {
    expect(resolveBrowserChannel({ profile: 'Profile 1' })).toBe('chrome');
  });

  it('leaves the default to resolveLaunchOptions', () => {
    expect(resolveBrowserChannel({})).toBeUndefined();
  });
});