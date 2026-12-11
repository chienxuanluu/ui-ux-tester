import fs from 'node:fs';
import path from 'node:path';
import { mapTheme, type ThemeMap } from '../../preflight/theme-map.js';
import { designTemplateFromMap } from '../../preflight/design-template.js';
import {
  checkPreflight,
  type DesignContextSummary,
  type PreflightResult
} from '../../preflight/input-check.js';
import { readThemeEnvironment } from '../../config/theme-toml.js';
import {
  machineProfile,
  recommendTestConfig,
  type MachineProfile,
  type TestRecommendation
} from '../../preflight/machine-profile.js';

export interface PagePreflight {
  page: string;
  map: ThemeMap;
  result: PreflightResult;
}

export interface PreflightReport {
  themeDir: string;
  preview: { kind: 'url' | 'environment'; value?: string };
  pages: PagePreflight[];
  machine: MachineProfile;
  recommendation: TestRecommendation;
  ready: boolean;
}

function icon(severity: 'error' | 'warning' | 'ok'): string {
  return severity === 'error' ? '✖' : severity === 'warning' ? '⚠' : '✔';
}

function formatMap(map: ThemeMap): string[] {
  const lines: string[] = [];
  lines.push(`  template: ${map.template}${map.templateFile ? ` → ${path.relative(map.themeDir, map.templateFile)}` : ' (not found)'}`);
  for (const section of map.sections) {
    const settings = section.settings.length ? ` · settings: ${section.settings.join(', ')}` : '';
    const blocks = section.blockTypes.length ? ` · blocks: ${section.blockTypes.join(', ')}` : '';
    lines.push(`  - ${section.id} (${section.type})${section.file ? ` ${section.file}` : ''}${settings}${blocks}`);
  }
  if (map.themeSettings.length) {
    const typography = map.themeSettings.filter(
      (s) => s.type === 'font_picker' || /font|line.?height|size/i.test(s.id)
    );
    if (typography.length) {
      lines.push(
        `  typography: ${typography
          .slice(0, 16)
          .map((s) => `${s.id} (${s.type})`)
          .join(', ')}${typography.length > 16 ? '…' : ''}`
      );
    }
    lines.push(
      `  theme settings: ${map.themeSettings
        .slice(0, 12)
        .map((s) => `${s.id} (${s.type})`)
        .join(', ')}${map.themeSettings.length > 12 ? '…' : ''}`
    );
  }
  return lines;
}

export async function preflightCommand(opts: Record<string, any>): Promise<number> {
  const themeDir = path.resolve(opts.themeDir ?? '.');
  const pages = opts.pages
    ? String(opts.pages)
        .split(',')
        .map((p: string) => p.trim())
        .filter(Boolean)
    : [String(opts.page ?? 'home')];
  const viewports = opts.viewports
    ? String(opts.viewports)
        .split(',')
        .map((v: string) => v.trim())
        .filter(Boolean)
    : ['desktop', 'mobile'];

  let designContext: DesignContextSummary | undefined;
  if (opts.designContext) {
    try {
      designContext = JSON.parse(fs.readFileSync(opts.designContext, 'utf8'));
    } catch (err) {
      console.error(`Cannot read design context: ${(err as Error).message}`);
      return 2;
    }
  }

  let storePasswordPresent: boolean | undefined;
  if (opts.environment) {
    try {
      storePasswordPresent = Boolean(
        readThemeEnvironment(opts.environment, path.join(themeDir, 'shopify.theme.toml')).password
      );
    } catch {
      storePasswordPresent = false;
    }
  }

  const pageReports: PagePreflight[] = pages.map((page) => {
    const map = mapTheme(themeDir, page);
    const result = checkPreflight({
      map,
      previewUrl: opts.previewUrl,
      environment: opts.environment,
      pages,
      viewports,
      figmaRef: opts.figmaRef,
      designContext,
      storePasswordPresent
    });
    return { page, map, result };
  });

  const report: PreflightReport = {
    themeDir,
    preview: opts.environment
      ? { kind: 'environment', value: opts.environment }
      : { kind: 'url', value: opts.previewUrl },
    pages: pageReports,
    machine: machineProfile(),
    recommendation: recommendTestConfig(),
    ready: pageReports.every((p) => p.result.ready)
  };

  const outputRoot = path.resolve(opts.outputDir ?? process.cwd(), 'output_uiux');
  fs.mkdirSync(outputRoot, { recursive: true });
  fs.writeFileSync(path.join(outputRoot, 'preflight.json'), JSON.stringify(report, null, 2), 'utf8');

  let templatePath: string | undefined;
  if (opts.writeDesignTemplate) {
    templatePath = path.resolve(opts.writeDesignTemplate);
    fs.mkdirSync(path.dirname(templatePath), { recursive: true });
    fs.writeFileSync(
      templatePath,
      JSON.stringify(designTemplateFromMap(pageReports[0].map, opts.figmaRef), null, 2),
      'utf8'
    );
    if (!opts.json) console.log(`\nDesign template: ${templatePath}`);
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Theme preflight — ${themeDir}`);
    console.log(
      `Preview: ${report.preview.kind}${report.preview.value ? ` (${report.preview.value})` : ''}`
    );
    console.log(`Viewports: ${viewports.join(', ')}`);
    console.log(
      `Machine: ${report.machine.cpuCores} cores · ${report.machine.totalMemGB}GB RAM (${report.machine.freeMemGB}GB free)`
    );
    console.log(
      `Recommended: --max-pages ${report.recommendation.maxPages} --max-groups-per-page ${report.recommendation.maxGroupsPerPage} --max-contexts ${report.recommendation.maxContexts}${report.recommendation.headless ? ' · headless' : ''}`
    );
    console.log(`  ${report.recommendation.reason}`);
    for (const page of pageReports) {
      console.log(`\nPage ${page.page}:`);
      for (const line of formatMap(page.map)) console.log(line);
      const errors = page.result.issues.filter((i) => i.severity === 'error');
      const warnings = page.result.issues.filter((i) => i.severity === 'warning');
      console.log('Inputs:');
      if (!errors.length && !warnings.length) console.log(`  ${icon('ok')} ready`);
      for (const issue of [...errors, ...warnings]) {
        console.log(`  ${icon(issue.severity)} ${issue.code}: ${issue.message}`);
        console.log(`     → ${issue.action}`);
      }
    }
    console.log(`\nPreflight report: ${path.join(outputRoot, 'preflight.json')}`);
  }

  return report.ready ? 0 : 2;
}