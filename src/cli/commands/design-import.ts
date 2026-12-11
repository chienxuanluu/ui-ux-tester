import fs from 'node:fs';
import path from 'node:path';
import { mapTheme } from '../../preflight/theme-map.js';
import type { DesignContext, DesignSectionSpec } from '../../design/compare.js';
import {
  figmaExportToDesignContext,
  mergeDesignContexts,
  type FigmaExport
} from '../../design/figma-export.js';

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
    viewport: opts.viewport
  });

  let context = result.context as DesignContext & {
    sections: Record<string, DesignSectionSpec>;
  };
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