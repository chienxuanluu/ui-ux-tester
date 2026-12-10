#!/usr/bin/env node
import { Command } from 'commander';
import { createRequire } from 'node:module';
import { runCommand } from './commands/run.js';
import { checkCommand } from './commands/check.js';
import { reportCommand } from './commands/report.js';
import { shareCommand } from './commands/share.js';
import { stateCommand } from './commands/state.js';
import { retestCommand } from './commands/retest.js';
import { linksCommand } from './commands/links.js';
import { preflightCommand } from './commands/preflight.js';
import { resolveBrowserChannel } from './browser-flags.js';

const program = new Command();
const pkg = createRequire(import.meta.url)('../../package.json') as { version: string };
program.name('uiux-test').description('UI/UX QA for Shopify theme previews').version(pkg.version);

program
  .command('run')
  .description('Create a session and run checks')
  .option('--preview-url <url>')
  .option('--environment <name>')
  .option('--pages <pages>', 'comma-separated page paths', 'home')
  .option('--link <link>', 'theme dev link to test: local|share|editor|gift-cards|1..n|url')
  .option('--groups <groups>', 'comma-separated check groups', 'typography,spacing,dom-w3c,a11y')
  .option('--viewports <viewports>', 'comma-separated viewport names', 'desktop')
  .option('--language <lang>', 'vi|en', 'en')
  .option('--figma-ref <ref>')
  .option('--design-context <path>', 'JSON DesignContext file (from Figma MCP or manual fallback)')
  .option('--no-design', 'explicitly run standards-only without design parity')
  .option('--session-id <id>')
  .option('--max-pages <n>', 'max parallel pages', '3')
  .option('--max-groups-per-page <n>', 'max parallel groups per page', '2')
  .option('--max-contexts <n>', 'max browser contexts', '6')
  .option('--timeout-ms <ms>', 'page timeout', '600000')
  .option('--headed', 'show the browser window while testing')
  .option('--browser <browser>', 'browser engine: chromium|chrome')
  .option('--channel <channel>', 'alias for --browser (chromium|chrome)')
  .option('--profile <profile>', 'Chrome profile name (Default, Profile 1) or user data directory')
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    const parsed = {
      ...opts,
      pages: String(opts.pages).split(',').map((s: string) => s.trim()),
      groups: String(opts.groups).split(',').map((s: string) => s.trim()),
      viewports: String(opts.viewports).split(',').map((s: string) => s.trim()),
      maxPages: Number(opts.maxPages),
      maxGroupsPerPage: Number(opts.maxGroupsPerPage),
      maxContexts: Number(opts.maxContexts),
      timeoutMs: Number(opts.timeoutMs),
      noDesign: opts.design === false,
      channel: resolveBrowserChannel(opts)
    };
    process.exitCode = await runCommand(parsed);
  });

program
  .command('check')
  .description('Run one page/group in an existing session')
  .requiredOption('--session <id>')
  .requiredOption('--page <pageId>')
  .option('--group <group>')
  .option('--viewport <name>', 'desktop|mobile', 'desktop')
  .option('--headed', 'show the browser window while testing')
  .option('--browser <browser>', 'browser engine: chromium|chrome')
  .option('--channel <channel>', 'alias for --browser (chromium|chrome)')
  .option('--profile <profile>', 'Chrome profile name (Default, Profile 1) or user data directory')
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    process.exitCode = await checkCommand({
      ...opts,
      channel: resolveBrowserChannel(opts)
    });
  });

program
  .command('retest')
  .description('Retest findings after dev fixes')
  .requiredOption('--session <id>')
  .option('--findings <ids>', 'comma-separated finding IDs')
  .option('--confirm', 'confirm location_changed matches')
  .option('--headed', 'show the browser window while testing')
  .option('--browser <browser>', 'browser engine: chromium|chrome')
  .option('--channel <channel>', 'alias for --browser (chromium|chrome)')
  .option('--profile <profile>', 'Chrome profile name (Default, Profile 1) or user data directory')
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    process.exitCode = await retestCommand({
      ...opts,
      channel: resolveBrowserChannel(opts)
    });
  });

program
  .command('links')
  .description('List preview links from shopify theme dev')
  .requiredOption('--environment <name>')
  .option('--json', 'print links as JSON')
  .action(async (opts) => {
    process.exitCode = await linksCommand(opts);
  });

program
  .command('preflight')
  .description('Map the theme codebase and validate test inputs before running')
  .option('--theme-dir <path>', 'theme root', '.')
  .option('--page <page>', 'page to map', 'home')
  .option('--pages <pages>', 'comma-separated pages')
  .option('--viewports <viewports>', 'desktop,mobile', 'desktop,mobile')
  .option('--preview-url <url>')
  .option('--environment <name>')
  .option('--figma-ref <ref>')
  .option('--design-context <path>')
  .option('--json', 'print the report as JSON')
  .option('--output-dir <path>', 'output root (default: cwd)')
  .action(async (opts) => {
    process.exitCode = await preflightCommand(opts);
  });

program
  .command('report')
  .description('Render report from state')
  .requiredOption('--session <id>')
  .option('--format <format>', 'html|markdown|json', 'html')
  .option('--language <lang>', 'vi|en')
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    process.exitCode = await reportCommand(opts);
  });

program
  .command('share')
  .description('Print local report path + tunnel instructions (no external calls)')
  .requiredOption('--session <id>')
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    process.exitCode = await shareCommand(opts);
  });

program
  .command('state')
  .description('Inspect or validate session state')
  .requiredOption('--session <id>')
  .option('--validate')
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    process.exitCode = await stateCommand(opts);
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(err.message ?? err);
  process.exitCode = 1;
});