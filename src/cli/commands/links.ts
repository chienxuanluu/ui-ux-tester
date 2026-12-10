import {
  startThemeDev,
  formatThemeDevLinks,
  type ThemeDevSession
} from '../../browser/theme-dev.js';

/**
 * Discover the links printed by `shopify theme dev` so the skill can show them
 * to the tester and let them choose which one to test.
 */
export async function linksCommand(opts: Record<string, any>): Promise<number> {
  if (!opts.environment) {
    console.error('Missing --environment <name>; preview links come from shopify theme dev.');
    return 2;
  }

  let dev: ThemeDevSession | undefined;
  try {
    dev = await startThemeDev(opts.environment, { collectMs: 2500 });
    if (opts.json) {
      console.log(JSON.stringify(dev.links, null, 2));
    } else {
      console.log('Preview links:');
      console.log(formatThemeDevLinks(dev.links));
      console.log('\nUse --link <kind|number|url> with `uiux-test run`.');
    }
    return 0;
  } finally {
    if (dev) {
      dev.sub.kill();
      await dev.sub.catch(() => undefined);
    }
  }
}