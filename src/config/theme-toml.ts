import fs from 'node:fs';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';

export interface ThemeEnvironment {
  store?: string;
  password?: string;
  /** Storefront preview password; distinct from the Shopify CLI theme token. */
  storefront_password?: string;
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
  return {
    store: env.store,
    password: env.password,
    storefront_password: env.storefront_password,
    theme: env.theme
  };
}

export function redactEnvironment(env: ThemeEnvironment): Record<string, unknown> {
  return {
    store: env.store,
    theme: env.theme,
    password: env.password ? '[REDACTED]' : undefined,
    storefront_password: env.storefront_password ? '[REDACTED]' : undefined
  };
}

/**
 * Read the storefront password for a session environment.
 * Priority: SHOPIFY_STOREFRONT_PASSWORD env → storefront_password → password.
 * The `password` key is often the Shopify CLI Theme Access token, which is NOT
 * accepted by the storefront password gate; hence the separate field.
 */
export function readStorePassword(environment?: string, filePath?: string): string | undefined {
  const fromEnv = process.env.SHOPIFY_STOREFRONT_PASSWORD;
  if (fromEnv) return fromEnv;
  if (!environment) return undefined;
  try {
    const env = readThemeEnvironment(environment, filePath);
    return env.storefront_password ?? env.password;
  } catch {
    return undefined;
  }
}