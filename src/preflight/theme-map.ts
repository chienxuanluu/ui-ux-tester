import fs from 'node:fs';
import path from 'node:path';

export interface ThemeSettingRef {
  id: string;
  type: string;
  label: string;
  group?: string;
}

export interface ThemeSectionMap {
  id: string;
  type: string;
  file?: string;
  settings: string[];
  blocks: string[];
  blockTypes: string[];
}

export interface ThemeMap {
  themeDir: string;
  template: string;
  templateFile: string;
  sections: ThemeSectionMap[];
  themeSettings: ThemeSettingRef[];
  liquidFiles: string[];
}

const PAGE_TEMPLATES: Record<string, string> = {
  home: 'index',
  '/': 'index',
  index: 'index',
  collection: 'collection',
  product: 'product',
  pdp: 'product',
  page: 'page',
  cart: 'cart',
  blog: 'blog',
  article: 'article',
  search: 'search',
  '404': '404'
};

function readJson(file: string): any {
  try {
    // Shopify's auto-generated JSON templates start with a /* ... */ banner.
    const text = fs
      .readFileSync(file, 'utf8')
      .replace(/^\s*\/\*[\s\S]*?\*\//, '')
      .trim();
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function extractSchema(file: string): any {
  if (!fs.existsSync(file)) return undefined;
  const text = fs.readFileSync(file, 'utf8');
  const match = text.match(/\{%\s*schema\s*%\}([\s\S]*?)\{%\s*endschema\s*%\}/);
  if (!match) return undefined;
  try {
    return JSON.parse(match[1]);
  } catch {
    return undefined;
  }
}

function listLiquidFiles(dir: string, root: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listLiquidFiles(full, root));
    else if (entry.name.endsWith('.liquid')) out.push(path.relative(root, full));
  }
  return out;
}

function sectionSettings(schema: any): string[] {
  if (!Array.isArray(schema?.settings)) return [];
  return schema.settings.map((s: any) => (s?.id ? String(s.id) : '')).filter(Boolean);
}

function sectionBlockTypes(schema: any): string[] {
  if (!Array.isArray(schema?.blocks)) return [];
  return schema.blocks.map((b: any) => (b?.type ? String(b.type) : '')).filter(Boolean);
}

function findSectionFile(themeDir: string, type: string): string | undefined {
  for (const ext of ['liquid', 'json']) {
    const file = path.join(themeDir, 'sections', `${type}.${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return undefined;
}

/**
 * Static map of a Shopify page template to sections, settings and blocks.
 * This is intentionally read-only and does not need a running storefront.
 */
export function mapTheme(themeDir: string, page: string): ThemeMap {
  const root = path.resolve(themeDir);
  const key = page === '/' ? 'home' : page.replace(/^\//, '').split('/')[0].toLowerCase();
  const template = PAGE_TEMPLATES[key] ?? key;
  const jsonTemplate = path.join(root, 'templates', `${template}.json`);
  const liquidTemplate = path.join(root, 'templates', `${template}.liquid`);
  const templateFile = fs.existsSync(jsonTemplate) ? jsonTemplate : liquidTemplate;

  const sections: ThemeSectionMap[] = [];
  const templateJson = fs.existsSync(jsonTemplate) ? readJson(jsonTemplate) : undefined;
  if (templateJson?.sections) {
    const order: string[] = Array.isArray(templateJson.order) ? templateJson.order : Object.keys(templateJson.sections);
    for (const id of order) {
      const section = templateJson.sections[id] ?? {};
      const type = String(section.type ?? id);
      const file = findSectionFile(root, type);
      const schema = file ? extractSchema(file) : undefined;
      sections.push({
        id,
        type,
        file: file ? path.relative(root, file) : undefined,
        settings: Array.from(new Set([...Object.keys(section.settings ?? {}), ...sectionSettings(schema)])),
        blocks: Object.keys(section.blocks ?? {}),
        blockTypes: Array.from(
          new Set([
            ...Object.values(section.blocks ?? {}).map((b: any) => String(b.type)),
            ...sectionBlockTypes(schema)
          ])
        ).filter(Boolean)
      });
    }
  } else if (fs.existsSync(liquidTemplate)) {
    const text = fs.readFileSync(liquidTemplate, 'utf8');
    const names = Array.from(text.matchAll(/\{%\s*section\s+['"]([^'"]+)['"]\s*%\}/g)).map((m) => m[1]);
    for (const type of Array.from(new Set(names))) {
      const file = findSectionFile(root, type);
      const schema = file ? extractSchema(file) : undefined;
      sections.push({
        id: type,
        type,
        file: file ? path.relative(root, file) : undefined,
        settings: sectionSettings(schema),
        blocks: [],
        blockTypes: sectionBlockTypes(schema)
      });
    }
  }

  const settingsSchema = readJson(path.join(root, 'config', 'settings_schema.json'));
  const themeSettings: ThemeSettingRef[] = [];
  if (Array.isArray(settingsSchema)) {
    for (const group of settingsSchema) {
      if (!group || group.name === 'theme_info' || !Array.isArray(group.settings)) continue;
      for (const setting of group.settings) {
        if (!setting?.id || !setting?.type) continue;
        themeSettings.push({
          id: String(setting.id),
          type: String(setting.type),
          label: String(setting.label ?? setting.id),
          group: group.name
        });
      }
    }
  }

  return {
    themeDir: root,
    template,
    templateFile: fs.existsSync(templateFile) ? templateFile : '',
    sections,
    themeSettings,
    liquidFiles: [
      ...listLiquidFiles(path.join(root, 'sections'), root),
      ...listLiquidFiles(path.join(root, 'snippets'), root)
    ]
  };
}