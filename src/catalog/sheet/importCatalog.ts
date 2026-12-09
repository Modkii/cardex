import type { BrandFile, CollectionsFile } from '../../domain/types';
import { assembleCatalog } from '../assemble';
import { findCatalogProblems } from '../validate';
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
  /** Linhas de cada arquivo, pela `tabKey` do nome. */
  tabs: Map<string, string[][]>;
  /** Nome do arquivo de cada chave, para citar nos erros; sem ele, vale a chave. */
  fileNames?: Map<string, string>;
  existing: { brandFiles: BrandFile[]; collectionsFile: CollectionsFile };
  /** Deixa versões saírem do catálogo. Sem isso, versão que some é erro: as capturas dela deixariam de contar. */
  allowRemovals?: boolean;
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
  /** Arquivos recebidos que não são de nenhuma marca (cada um também é um erro). */
  ignoredTabs: string[];
  /** Com qualquer erro, nada deve ser gravado. */
  errors: string[];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const versionIds = (files: BrandFile[]) =>
  files.flatMap((file) => file.models.flatMap((model) => model.generations.map((generation) => generation.id)));

/** IDs antigos das versões: cada um é de uma versão que foi juntada em outra (a captura continua contando). */
const formerVersionIds = (files: BrandFile[]) =>
  files.flatMap((file) => file.models.flatMap((model) => model.generations.flatMap((generation) => generation.formerIds ?? [])));

const REMOVAL_HINT =
  'Versão que sai deixa de contar nas capturas. Se você só mudou um nome, escreva o ID antigo na coluna ID da linha. ' +
  'Se juntou versões, escreva os IDs das que saíram na coluna "IDs antigos" da versão que ficou. ' +
  'Para tirar de propósito, rode: npm run catalog:import:remove';

/** Um erro por versão que sairia (ou um só por marca que sairia inteira), mais a dica de como resolver. */
function removalErrors(existing: BrandFile[], removedIds: Set<string>, removedBrandIds: Set<string>): string[] {
  const errors: string[] = [];
  for (const file of existing) {
    const all = file.models.flatMap((model) => model.generations.map((generation) => ({ model, generation })));
    if (removedBrandIds.has(file.brand.id)) {
      errors.push(`${file.brand.name}: a marca sairia do catálogo, com as ${all.length} versões dela`);
      continue;
    }
    for (const { model, generation } of all) {
      if (!removedIds.has(generation.id)) continue;
      const name = generation.name === model.name ? model.name : `${model.name} ${generation.name}`;
      errors.push(`${file.brand.name}: a versão "${generation.id}" (${name}) sairia do catálogo`);
    }
  }
  return errors.length > 0 ? [...errors, REMOVAL_HINT] : [];
}

/** Decide o que a importação grava, sem tocar em arquivo nenhum. */
export function planImport({ tabs, fileNames, existing, allowRemovals = false }: ImportInput): ImportPlan {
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
  /** Onde cada coisa foi lida, para os erros da validação: "generation:porsche-911-993" → "Porsche, linha 2". */
  const places = new Map<string, string>();
  for (const [id, line] of brands.lines) places.set(`brand:${id}`, `Marcas, linha ${line}`);

  const brandFiles: BrandFile[] = [];
  for (const brand of brands.value) {
    const key = [tabKey(brand.name), tabKey(brand.id)].find((candidate) => tabs.has(candidate));
    // Manter os dados antigos da marca aqui faria a importação dar certo sem ler nada do que foi editado.
    if (key === undefined) {
      errors.push(`Marca "${brand.name}": falta o arquivo "${brand.name}.csv"`);
      continue;
    }
    usedTabs.add(key);
    const parsed = parseBrandTab(brand, tabs.get(key) ?? []);
    errors.push(...parsed.errors);
    for (const [id, line] of parsed.lines) places.set(`generation:${id}`, `${brand.name}, linha ${line}`);
    for (const model of parsed.value) {
      const line = parsed.lines.get(model.generations[0]?.id ?? '');
      if (line !== undefined) places.set(`model:${model.id}`, `${brand.name}, linha ${line}`);
    }
    brandFiles.push({ brand, models: parsed.value });
  }
  brandFiles.sort((a, b) => (a.brand.id < b.brand.id ? -1 : a.brand.id > b.brand.id ? 1 : 0));

  let collectionsFile = existing.collectionsFile;
  const collectionsRows = tabs.get(COLLECTIONS_TAB);
  if (collectionsRows) {
    const parsed = parseCollectionsTab(collectionsRows);
    errors.push(...parsed.errors);
    for (const [id, line] of parsed.lines) places.set(`collection:${id}`, `Coleções, linha ${line}`);
    collectionsFile = { collections: parsed.value };
  }

  // Arquivo com o nome trocado ("Porsche revisado.csv") não pode passar em silêncio: ninguém o leria.
  const ignoredTabs = [...tabs.keys()].filter((key) => !usedTabs.has(key)).sort();
  for (const key of ignoredTabs) {
    errors.push(`Arquivo "${fileNames?.get(key) ?? key}": não é de nenhuma marca de "Marcas" (o nome do arquivo precisa ser o da marca)`);
  }

  // Com erro na planilha o catálogo fica incompleto: validar daria erros em cascata ("sem modelos"),
  // e as linhas que ficaram de fora pareceriam versões removidas.
  const sheetIsClean = errors.length === 0;
  if (sheetIsClean) {
    for (const problem of findCatalogProblems(assembleCatalog(brandFiles, collectionsFile))) {
      const place = places.get(`${problem.kind}:${problem.id}`);
      errors.push(place ? `${place}: ${problem.message}` : problem.message);
    }
  }

  const brandIds = new Set(brandFiles.map((file) => file.brand.id));
  const keptVersions = new Set([...versionIds(brandFiles), ...formerVersionIds(brandFiles)]);
  const removedBrandIds = [...existingById.keys()].filter((id) => !brandIds.has(id)).sort();
  const removedIds = versionIds(existing.brandFiles)
    .filter((id) => !keptVersions.has(id))
    .sort();
  if (sheetIsClean && !allowRemovals) {
    errors.push(...removalErrors(existing.brandFiles, new Set(removedIds), new Set(removedBrandIds)));
  }

  return {
    brandFiles,
    collectionsFile,
    updatedBrandIds: brandFiles.filter((file) => !same(file, existingById.get(file.brand.id))).map((file) => file.brand.id),
    removedBrandIds,
    collectionsUpdated: !same(collectionsFile, existing.collectionsFile),
    removedIds,
    ignoredTabs,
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
