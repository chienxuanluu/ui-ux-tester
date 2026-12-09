export interface ShopifyDevMcpClient {
  lookup(query: string): Promise<unknown>;
}

/**
 * Optional Shopify Dev MCP lookup (FR-021 SHOULD). Missing MCP MUST NOT block checks.
 * Returns null when unavailable; callers fall back to catalogue/knowledge.
 */
export async function lookupShopifyDev(
  query: string,
  client?: ShopifyDevMcpClient
): Promise<unknown | null> {
  if (!client) return null;
  try {
    return await client.lookup(query);
  } catch {
    return null;
  }
}

export function isShopifyDevMcpAvailable(client?: ShopifyDevMcpClient): boolean {
  return Boolean(client);
}