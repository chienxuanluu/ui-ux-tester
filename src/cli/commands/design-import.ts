import fs from 'node:fs';
import path from 'node:path';
import { mapTheme } from '../../preflight/theme-map.js';
import type { DesignContext, DesignSectionSpec } from '../../design/compare.js';
import {
  figmaExportToDesignContext,
  mergeDesignContexts,
  type FigmaExport
} from '../../design/figma-export.js';

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
}

export async function designImportCommand(opts: Record<string, any>): Promise<number> {
  if (!opts.input) {
    console.error('Missing --input <figma-export.json>');
    return 2;
  }
  let raw: any;
  try {
    raw = JSON.parse(fs.readFileSync(path.resolve(opts.input), 'utf8'));
  } catch (err) {
    console.error(`Cannot read input: ${(err as Error).message}`);
    return 2;
  }

  const output = path.resolve(opts.output ?? './design-context.json');
  if (raw.sections && !raw.frames) {
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(raw, null, 2), 'utf8');
    console.log(`Design context copied to ${output}`);
    return 0;
  }
  if (!Array.isArray(raw.frames) || raw.frames.length === 0) {
    console.error('Input is neither a design-context.json nor a Figma export with frames.');
    return 2;
  }

  const themeDir = path.resolve(opts.themeDir ?? process.cwd());
  let themeMap;
  try {
    themeMap = mapTheme(themeDir, String(opts.page ?? 'home'));
  } catch {
    themeMap = undefined;
  }

  const result = figmaExportToDesignContext(raw as FigmaExport, {
    themeMap,
    ref: opts.figmaRef ?? (raw.file?.key ? `figma://${raw.file.key}` : undefined),
    viewport: opts.viewport,
    target: opts.target
  });

  let context = result.context as DesignContext & {
    sections: Record<string, DesignSectionSpec>;
  };
  if (opts.assetsDir) {
    const assetsDir = path.resolve(opts.assetsDir);
    for (const [key, section] of Object.entries(context.sections)) {
      const names = [key, slugify(section.name ?? key)];
      for (const name of names) {
        const candidates = opts.viewport ? [`${name}-${opts.viewport}`, name] : [name];
        let found: string | undefined;
        for (const candidate of candidates) {
          for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
            const file = path.join(assetsDir, `${candidate}.${ext}`);
            if (fs.existsSync(file)) {
              found = file;
              break;
            }
          }
          if (found) break;
        }
        if (!found) continue;
        if (opts.viewport) {
          section.viewports = section.viewports ?? {};
          section.viewports[opts.viewport] = {
            ...(section.viewports[opts.viewport] ?? { elements: {} }),
            screenshotPath: found
          };
        } else {
          section.screenshotPath = found;
        }
        break;
      }
    }
  }
  let merged = false;
  if (opts.merge && fs.existsSync(output)) {
    try {
      const existing = JSON.parse(fs.readFileSync(output, 'utf8')) as DesignContext;
      context = mergeDesignContexts(existing, context) as typeof context;
      merged = true;
    } catch {
      // Keep the incoming context when the existing file is unreadable.
    }
  }

  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(context, null, 2), 'utf8');

  if (opts.json) {
    console.log(
      JSON.stringify({ output, merged, mapping: result.mapping, warnings: result.warnings }, null, 2)
    );
  } else {
    console.log(`Design context: ${output}${merged ? ' (merged)' : ''}`);
    for (const item of result.mapping) {
      console.log(
        `${item.matched ? '✔' : '⚠'} ${item.frame} → ${item.sectionKey} (${item.reason ?? ''})`
      );
    }
    for (const warning of result.warnings) console.log(`⚠ ${warning}`);
    console.log('\nReview selectors and expected values before running with --design-context.');
  }
  return 0;
}