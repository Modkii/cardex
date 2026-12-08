import type { BrandFile, CollectionsFile } from '../../domain/types';
import { assembleCatalog } from '../assemble';
import { validateCatalog } from '../validate';
import { parseBrandTab, parseBrandsTab, parseCollectionsTab, slugify } from './parseSheet';

const BRANDS_TAB = 'marcas';
const COLLECTIONS_TAB = 'colecoes';
const HELP_TAB = 'como-editar';

/** Chave de uma aba: o nome sem acento, caixa nem pontuação ("BMW-M" e "BMW M" dão a mesma). */
export function tabKey(name: string): string {
  return slugify(name);
}

/** "Cardex — Catálogo - Porsche.csv" (como o Sheets baixa) → "Porsche". */
export function tabNameFromFile(fileName: string): string {
  const base = fileName.replace(/\.(csv|json)$/i, '');
  const separator = base.lastIndexOf(' - ');
  return separator >= 0 ? base.slice(separator + 3) : base;
}

export interface ImportInput {
  /** Linhas de cada aba, pela `tabKey` do nome. */
  tabs: Map<string, string[][]>;
  existing: { brandFiles: BrandFile[]; collectionsFile: CollectionsFile };
}

export interface ImportPlan {
  /** Em ordem de ID da marca. */
  brandFiles: BrandFile[];
  collectionsFile: CollectionsFile;
  /** Marcas cujo arquivo precisa ser gravado (novas ou diferentes do que existe). */
  updatedBrandIds: string[];
  /** Marcas que existiam e saíram da aba "Marcas". */
  removedBrandIds: string[];
  collectionsUpdated: boolean;
  /** Versões que existiam e sumiram: as capturas delas deixam de contar. */
  removedIds: string[];
  /** Abas recebidas que não são de nenhuma marca. */
  ignoredTabs: string[];
  /** Com qualquer erro, nada deve ser gravado. */
  errors: string[];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const versionIds = (files: BrandFile[]) =>
  files.flatMap((file) => file.models.flatMap((model) => model.generations.map((generation) => generation.id)));

/** Decide o que a importação grava, sem tocar em arquivo nenhum. */
export function planImport({ tabs, existing }: ImportInput): ImportPlan {
  const brandsRows = tabs.get(BRANDS_TAB);
  if (!brandsRows) {
    return {
      brandFiles: existing.brandFiles,
      collectionsFile: existing.collectionsFile,
      updatedBrandIds: [],
      removedBrandIds: [],
      collectionsUpdated: false,
      removedIds: [],
      ignoredTabs: [],
      errors: ['Falta a aba "Marcas"'],
    };
  }

  const brands = parseBrandsTab(brandsRows);
  const errors = [...brands.errors];
  const existingById = new Map(existing.brandFiles.map((file) => [file.brand.id, file]));
  const usedTabs = new Set([BRANDS_TAB, COLLECTIONS_TAB, HELP_TAB]);

  const brandFiles: BrandFile[] = [];
  for (const brand of brands.value) {
    const key = [tabKey(brand.name), tabKey(brand.id)].find((candidate) => tabs.has(candidate));
    const current = existingById.get(brand.id);
    if (key !== undefined) {
      usedTabs.add(key);
      const parsed = parseBrandTab(brand, tabs.get(key) ?? []);
      errors.push(...parsed.errors);
      brandFiles.push({ brand, models: parsed.value });
    } else if (current) {
      brandFiles.push({ brand, models: current.models });
    } else {
      errors.push(`Marca "${brand.name}": falta a aba e não há arquivo`);
    }
  }
  brandFiles.sort((a, b) => (a.brand.id < b.brand.id ? -1 : a.brand.id > b.brand.id ? 1 : 0));

  let collectionsFile = existing.collectionsFile;
  const collectionsRows = tabs.get(COLLECTIONS_TAB);
  if (collectionsRows) {
    const parsed = parseCollectionsTab(collectionsRows);
    errors.push(...parsed.errors);
    collectionsFile = { collections: parsed.value };
  }

  // Com erro na planilha o catálogo fica incompleto, e validar daria erros em cascata ("sem modelos").
  if (errors.length === 0) errors.push(...validateCatalog(assembleCatalog(brandFiles, collectionsFile)));

  const brandIds = new Set(brandFiles.map((file) => file.brand.id));
  const keptVersions = new Set(versionIds(brandFiles));
  return {
    brandFiles,
    collectionsFile,
    updatedBrandIds: brandFiles.filter((file) => !same(file, existingById.get(file.brand.id))).map((file) => file.brand.id),
    removedBrandIds: [...existingById.keys()].filter((id) => !brandIds.has(id)).sort(),
    collectionsUpdated: !same(collectionsFile, existing.collectionsFile),
    removedIds: versionIds(existing.brandFiles)
      .filter((id) => !keptVersions.has(id))
      .sort(),
    ignoredTabs: [...tabs.keys()].filter((key) => !usedTabs.has(key)).sort(),
    errors,
  };
}

/** "aston-martin" → "astonMartin", para servir de nome de import. */
function importName(brandId: string): string {
  const name = brandId.replace(/-([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());
  return /^\d/.test(name) ? `brand${name}` : name;
}

/** Conteúdo de `src/catalog/data/index.ts` para as marcas dadas, em ordem de ID. */
export function brandIndexSource(brandIds: string[]): string {
  const ids = [...brandIds].sort();
  return [
    '// Gerado por `npm run catalog:import`. Não edite à mão.',
    "import type { BrandFile, CollectionsFile } from '../../domain/types';",
    ...ids.map((id) => `import ${importName(id)} from './brands/${id}.json';`),
    "import collections from './collections.json';",
    '',
    `export const brandFiles = [${ids.map(importName).join(', ')}] as BrandFile[];`,
    'export const collectionsFile = collections as CollectionsFile;',
    '',
  ].join('\n');
}
