export const DEFAULT_CONCURRENCY = { maxPages: 3, maxGroupsPerPage: 2, maxContexts: 6 };
export const CONCURRENCY_CAPS = { maxPages: 8, maxGroupsPerPage: 4, maxContexts: 12 };

export function resolveConcurrency(opts: Partial<typeof DEFAULT_CONCURRENCY> = {}) {
  return {
    maxPages: Math.min(opts.maxPages ?? DEFAULT_CONCURRENCY.maxPages, CONCURRENCY_CAPS.maxPages),
    maxGroupsPerPage: Math.min(opts.maxGroupsPerPage ?? DEFAULT_CONCURRENCY.maxGroupsPerPage, CONCURRENCY_CAPS.maxGroupsPerPage),
    maxContexts: Math.min(opts.maxContexts ?? DEFAULT_CONCURRENCY.maxContexts, CONCURRENCY_CAPS.maxContexts)
  };
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}