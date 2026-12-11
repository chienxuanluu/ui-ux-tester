import fs from 'node:fs';
import path from 'node:path';
import { fetchFigmaExport } from '../../design/figma-rest.js';

export async function figmaExtractCommand(opts: Record<string, any>): Promise<number> {
  if (!opts.ref) {
    console.error('Missing --ref <figma-url>');
    return 2;
  }
  const token = process.env.FIGMA_TOKEN;
  if (!token) {
    console.error(
      'FIGMA_TOKEN is not set. Either set a Figma personal access token ' +
        '(Figma → Settings → Security → Personal access tokens) or use the local plugin ' +
        'in figma-plugin/ (no token or Dev Mode required).'
    );
    return 2;
  }

  try {
    const exported = await fetchFigmaExport(opts.ref, token);
    const output = path.resolve(opts.output ?? './figma-export.json');
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(exported, null, 2), 'utf8');
    if (opts.json) {
      console.log(
        JSON.stringify(
          { output, file: exported.file, frames: exported.frames.map((f) => f.name) },
          null,
          2
        )
      );
    } else {
      console.log(`Figma export: ${output}`);
      console.log(`Frames: ${exported.frames.length}`);
      for (const frame of exported.frames) console.log(`- ${frame.name}`);
      console.log(`\nNext: uiux-test design:import --input ${output} --theme-dir . --page home`);
    }
    return 0;
  } catch (err) {
    console.error(`Figma extract failed: ${(err as Error).message}`);
    return 1;
  }
}