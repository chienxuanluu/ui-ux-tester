import fs from 'node:fs';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';

export interface ThemeEnvironment {
  store?: string;
  password?: string;
  theme?: string;
}

/**
 * Reads an environment from shopify.theme.toml.
 * SECURITY: password is returned for local CLI use only and MUST NEVER be logged,
 * written to output_uiux, or embedded in reports.
 */
export function readThemeEnvironment(
  name: string,
  filePath = path.resolve(process.cwd(), 'shopify.theme.toml')
): ThemeEnvironment {
  if (!fs.existsSync(filePath)) {
    throw new Error(`shopify.theme.toml not found at ${filePath}`);
  }
  const data = parseToml(fs.readFileSync(filePath, 'utf8')) as Record<string, any>;
  const env = data.environments?.[name];
  if (!env) {
    throw new Error(`Environment "${name}" not found in shopify.theme.toml`);
  }
  return { store: env.store, password: env.password, theme: env.theme };
}

export function redactEnvironment(env: ThemeEnvironment): Record<string, unknown> {
  return { store: env.store, theme: env.theme, password: env.password ? '[REDACTED]' : undefined };
}

/**
 * Read the storefront password for a session environment.
 * Missing file/environment or a password-less env yields undefined; the password
 * is only used in memory to pass the storefront gate and is never persisted.
 */
export function readStorePassword(environment?: string, filePath?: string): string | undefined {
  if (!environment) return undefined;
  try {
    return readThemeEnvironment(environment, filePath).password;
  } catch {
    return undefined;
  }
}