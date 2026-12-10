import { describe, it, expect } from 'vitest';
import { resolveLaunchOptions } from '../../src/browser/playwright-manager.js';

describe('browser launch options', () => {
  it('runs headless Chromium by default', () => {
    expect(resolveLaunchOptions()).toEqual({
      headless: true,
      channel: 'chromium',
      profile: undefined
    });
  });

  it('opens a visible browser when headed is requested', () => {
    expect(resolveLaunchOptions({ headed: true })).toEqual({
      headless: false,
      channel: 'chromium',
      profile: undefined
    });
  });

  it('uses the installed Chrome channel when requested', () => {
    expect(resolveLaunchOptions({ channel: 'chrome' })).toEqual({
      headless: true,
      channel: 'chrome',
      profile: undefined
    });
  });

  it('passes a Chrome profile through', () => {
    expect(resolveLaunchOptions({ channel: 'chrome', profile: 'Profile 1' })).toEqual({
      headless: true,
      channel: 'chrome',
      profile: 'Profile 1'
    });
  });

  it('rejects an unsupported channel', () => {
    expect(() => resolveLaunchOptions({ channel: 'firefox' })).toThrow(/channel/i);
  });

  it('rejects an empty profile', () => {
    expect(() => resolveLaunchOptions({ channel: 'chrome', profile: '   ' })).toThrow(/profile/i);
  });
});