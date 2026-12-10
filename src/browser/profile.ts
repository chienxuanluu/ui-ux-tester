import os from 'node:os';
import path from 'node:path';

export type BrowserChannel = 'chrome' | 'chromium';

/** Default on-disk user data directory for the selected browser engine. */
export function defaultUserDataDir(channel: BrowserChannel): string {
  if (process.platform === 'darwin') {
    return path.join(
      os.homedir(),
      'Library',
      'Application Support',
      channel === 'chrome' ? 'Google/Chrome' : 'Chromium'
    );
  }
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
    return path.join(
      local,
      channel === 'chrome' ? 'Google/Chrome/User Data' : 'Chromium/User Data'
    );
  }
  return path.join(os.homedir(), channel === 'chrome' ? '.config/google-chrome' : '.config/chromium');
}

export interface ResolvedProfile {
  userDataDir: string;
  profileDirectory?: string;
}

/**
 * Accepts either a Chrome profile name ("Default", "Profile 1") or a path.
 * A path ending in a profile folder uses its parent as userDataDir; any other
 * path is treated as a dedicated persistent user data directory.
 */
export function resolveProfile(
  profile: string,
  channel: BrowserChannel = 'chrome'
): ResolvedProfile {
  const value = profile.trim();
  if (!value) throw new Error('Browser profile must not be empty');

  const expanded = value.startsWith('~') ? path.join(os.homedir(), value.slice(1)) : value;
  const isPath = expanded.includes('/') || expanded.includes('\\');
  if (!isPath) {
    return { userDataDir: defaultUserDataDir(channel), profileDirectory: expanded };
  }

  const abs = path.resolve(expanded);
  const base = path.basename(abs);
  if (base === 'Default' || /^Profile \d+$/i.test(base)) {
    return { userDataDir: path.dirname(abs), profileDirectory: base };
  }
  return { userDataDir: abs };
}