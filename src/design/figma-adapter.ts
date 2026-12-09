import type { DesignContext } from './compare.js';
import { fallbackDesignContext } from './fallback.js';

export interface FigmaMcpClient {
  getDesignContext(ref: string): Promise<Record<string, string>>;
}

/**
 * Optional Figma Dev Mode MCP adapter. When no ref/client is available, returns a
 * fallback context (NEEDS_REVIEW) rather than blocking checks or fabricating values.
 */
export async function loadFigmaDesign(
  ref?: string,
  client?: FigmaMcpClient
): Promise<DesignContext> {
  if (!ref || !client) {
    return fallbackDesignContext(undefined, undefined, ref);
  }
  try {
    const values = await client.getDesignContext(ref);
    return { source: 'figma', values, fallbackUsed: false, ref };
  } catch {
    return fallbackDesignContext(undefined, undefined, ref);
  }
}