#!/usr/bin/env node
import { Command } from 'commander';
import { runCommand } from './commands/run.js';
import { checkCommand } from './commands/check.js';
import { reportCommand } from './commands/report.js';
import { shareCommand } from './commands/share.js';
import { stateCommand } from './commands/state.js';
import { retestCommand } from './commands/retest.js';

const program = new Command();
program.name('uiux-test').description('UI/UX QA for Shopify theme previews').version('0.1.0');

program
  .command('run')
  .description('Create a session and run checks')
  .option('--preview-url <url>')
  .option('--environment <name>')
  .option('--pages <pages>', 'comma-separated page paths', 'home')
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
      noDesign: opts.design === false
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
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    process.exitCode = await checkCommand(opts);
  });

program
  .command('retest')
  .description('Retest findings after dev fixes')
  .requiredOption('--session <id>')
  .option('--findings <ids>', 'comma-separated finding IDs')
  .option('--confirm', 'confirm location_changed matches')
  .option('--output-dir <path>', 'output root (default: cwd / target project)')
  .action(async (opts) => {
    process.exitCode = await retestCommand(opts);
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