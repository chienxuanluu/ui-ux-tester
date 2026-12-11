import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020Module from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';

const Ajv2020: any = (Ajv2020Module as any).default ?? Ajv2020Module;
const addFormats: any = (addFormatsModule as any).default ?? addFormatsModule;
import { parse as parseYaml } from 'yaml';
import type { Catalogue } from '../types/domain.js';

let validator: any = null;

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function cataloguePath(): string {
  return path.join(pluginRoot, 'standards', 'catalogue.yaml');
}

function getValidator() {
  if (validator) return validator;
  const schemaPath = path.join(
    pluginRoot,
    'specs',
    '001-shopify-theme-ui-qa',
    'contracts',
    'check-catalogue.schema.json'
  );
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  validator = ajv.compile(schema);
  return validator;
}

export function validateCatalogue(data: unknown): Catalogue {
  const validate = getValidator();
  if (!validate(data)) {
    throw new Error(
      'Invalid catalogue: ' + JSON.stringify(validate.errors, null, 2)
    );
  }
  return data as Catalogue;
}

export function loadCatalogue(filePath?: string): Catalogue {
  const target = filePath ?? cataloguePath();
  const raw = fs.readFileSync(target, 'utf8');
  const data = parseYaml(raw);
  return validateCatalogue(data);
}