import { RARITY_ORDER, rarityMeta } from '../../domain/rarity';
import type { Brand, CarModel, Collection, Generation, Rarity, Specs } from '../../domain/types';
import { normalizeText } from '../text';
import { isValidYears } from '../validate';

/** O que uma aba da planilha virou, mais os erros com aba e linha. */
export interface SheetResult<T> {
  value: T;
  errors: string[];
  /** Linha de cada ID lido (na aba de uma marca, o ID da versão), para citar nos erros que a validação acha depois. */
  lines: Map<string, number>;
}

/** "Huracán" → "huracan"; "917/30" → "917-30". */
export function slugify(text: string): string {
  return normalizeText(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "1994 - 1998" → "1994–1998"; "2019-atual" → "2019–hoje". */
export function normalizeYears(text: string): string {
  return text
    .trim()
    .replace(/\s*[-–—]\s*/g, '–')
    .replace(/–(atual|atualmente|presente|hoje|agora)$/i, '–hoje');
}

/** Etiqueta da década do primeiro ano: "1994–1998" → "anos-90"; "2003–2006" → "anos-2000". */
export function decadeTag(years: string): string | null {
  const match = /^(\d{4})/.exec(years.trim());
  if (!match) return null;
  const decade = Math.floor(Number(match[1]) / 10) * 10;
  return decade >= 1910 && decade < 2000 ? `anos-${decade % 100}` : `anos-${decade}`;
}

/**
 * Número como se digita no Brasil: "5,6" → 5.6; "1.270" → 1270; "1.234,5" → 1234.5.
 * Vazio → undefined; qualquer outra coisa ("640 cv") → NaN.
 */
export function parseSheetNumber(text: string): number | undefined {
  const raw = text.trim();
  if (raw === '') return undefined;
  let plain = raw;
  if (raw.includes(',') && raw.includes('.')) {
    // O último separador é o decimal; o outro é de milhar.
    plain = raw.lastIndexOf(',') > raw.lastIndexOf('.') ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(/,/g, '');
  } else if (raw.includes(',')) {
    plain = raw.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) {
    plain = raw.replace(/\./g, '');
  }
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : Number.NaN;
}

const RARITY_BY_TEXT = new Map<string, Rarity>();
for (const id of RARITY_ORDER) {
  RARITY_BY_TEXT.set(id, id);
  RARITY_BY_TEXT.set(normalizeText(rarityMeta(id).label), id);
}

/** Aceita o nome ("Lendário") ou o id ("lendario"), sem acento nem caixa. */
export function parseRarity(text: string): Rarity | null {
  return RARITY_BY_TEXT.get(normalizeText(text)) ?? null;
}

/**
 * Posição da coluna com um desses nomes (já sem acento e em minúsculas); -1 se não há.
 * O nome exato vence; sem ele, vale a primeira coluna que começa com um deles ("Potência (cv)").
 * Assim uma coluna a mais chamada "ID antigo" não toma o lugar da coluna "ID".
 */
function findColumn(header: string[], ...names: string[]): number {
  const cells = header.map(normalizeText);
  const exact = cells.findIndex((cell) => names.includes(cell));
  return exact >= 0 ? exact : cells.findIndex((cell) => names.some((name) => cell.startsWith(name)));
}

function cellAt(row: string[], index: number): string {
  return index < 0 ? '' : (row[index] ?? '').trim();
}

function isEmptyRow(row: string[]): boolean {
  return row.every((cell) => cell.trim() === '');
}

/** Chama `each` para cada linha preenchida depois do cabeçalho, com o número da linha na planilha. */
function forEachRow(rows: string[][], each: (row: string[], line: number) => void) {
  rows.slice(1).forEach((row, index) => {
    if (!isEmptyRow(row)) each(row, index + 2);
  });
}

const SPEC_COLUMNS: { key: keyof Specs; prefixes: string[] }[] = [
  { key: 'hp', prefixes: ['potencia'] },
  { key: 'zeroTo100', prefixes: ['0-100', '0–100', '0 a 100'] },
  { key: 'topSpeedKmh', prefixes: ['vel'] },
  { key: 'unitsProduced', prefixes: ['unidades'] },
];

/** Aba de uma marca: uma linha por versão. Os modelos saem na ordem em que aparecem. */
export function parseBrandTab(brand: Brand, rows: string[][]): SheetResult<CarModel[]> {
  const header = rows[0] ?? [];
  const required = [
    { label: 'Modelo', index: findColumn(header, 'modelo') },
    { label: 'Versão', index: findColumn(header, 'versao') },
    { label: 'Anos', index: findColumn(header, 'anos') },
    { label: 'Raridade', index: findColumn(header, 'raridade') },
  ];
  const missing = required.filter((column) => column.index < 0);
  if (missing.length > 0) {
    return { value: [], errors: missing.map((column) => `${brand.name}: falta a coluna "${column.label}"`), lines: new Map() };
  }

  const tagsColumn = findColumn(header, 'etiqueta', 'tag');
  const factColumn = findColumn(header, 'curiosidade');
  const idColumn = findColumn(header, 'id');
  const formerIdsColumn = findColumn(header, 'ids antigos');
  const specColumns = SPEC_COLUMNS.map(({ key, prefixes }) => ({ key, index: findColumn(header, ...prefixes) }));

  const errors: string[] = [];
  const models: CarModel[] = [];
  const modelsById = new Map<string, CarModel>();
  const lineById = new Map<string, number>();

  forEachRow(rows, (row, line) => {
    const where = `${brand.name}, linha ${line}`;
    const [modelName, versionName, yearsText, rarityText] = required.map((column) => cellAt(row, column.index)) as [
      string,
      string,
      string,
      string,
    ];
    const blank = required.filter((column) => cellAt(row, column.index) === '');
    if (blank.length > 0) {
      for (const column of blank) errors.push(`${where}: falta "${column.label}"`);
      return;
    }

    const rowErrors: string[] = [];
    const rarity = parseRarity(rarityText);
    if (!rarity) rowErrors.push(`${where}: raridade "${rarityText}" não existe`);
    const years = normalizeYears(yearsText);
    if (!isValidYears(years)) rowErrors.push(`${where}: anos "${yearsText}" fora do formato 1994–1998`);

    const specs: Specs = {};
    for (const { key, index } of specColumns) {
      const text = cellAt(row, index);
      const value = parseSheetNumber(text);
      if (value === undefined) continue;
      if (Number.isNaN(value)) rowErrors.push(`${where}: "${text}" não é um número (${(header[index] ?? '').trim()})`);
      else specs[key] = value;
    }
    if (!rarity || rowErrors.length > 0) {
      errors.push(...rowErrors);
      return;
    }

    const modelId = `${brand.id}-${slugify(modelName)}`;
    const versionSlug = slugify(versionName);
    const id = cellAt(row, idColumn) || (versionSlug === slugify(modelName) ? modelId : `${modelId}-${versionSlug}`);
    const firstLine = lineById.get(id);
    if (firstLine !== undefined) {
      errors.push(`${brand.name}, linhas ${firstLine} e ${line}: o ID "${id}" se repete`);
      return;
    }
    lineById.set(id, line);

    const tags: string[] = [];
    for (const tag of [...cellAt(row, tagsColumn).split(/[,;]/).map(slugify), decadeTag(years)]) {
      if (tag && !tags.includes(tag)) tags.push(tag);
    }

    const generation: Generation = { id, name: versionName, years, rarity, tags, specs };
    const fact = cellAt(row, factColumn);
    if (fact) generation.fact = fact;
    const formerIds = cellAt(row, formerIdsColumn).split(/[\s,;]+/).filter(Boolean);
    if (formerIds.length > 0) generation.formerIds = formerIds;

    let model = modelsById.get(modelId);
    if (!model) {
      model = { id: modelId, brandId: brand.id, name: modelName, generations: [] };
      modelsById.set(modelId, model);
      models.push(model);
    }
    model.generations.push(generation);
  });

  return { value: models, errors, lines: lineById };
}

/** Aba "Marcas": ID, Nome, País. ID vazio vem do nome. */
export function parseBrandsTab(rows: string[][]): SheetResult<Brand[]> {
  const header = rows[0] ?? [];
  const nameColumn = findColumn(header, 'nome');
  if (nameColumn < 0) return { value: [], errors: ['Marcas: falta a coluna "Nome"'], lines: new Map() };
  const idColumn = findColumn(header, 'id');
  const countryColumn = findColumn(header, 'pais');

  const errors: string[] = [];
  const brands: Brand[] = [];
  const lines = new Map<string, number>();
  forEachRow(rows, (row, line) => {
    const name = cellAt(row, nameColumn);
    if (name === '') {
      errors.push(`Marcas, linha ${line}: falta "Nome"`);
      return;
    }
    const id = cellAt(row, idColumn) || slugify(name);
    brands.push({ id, name, country: cellAt(row, countryColumn).toUpperCase() });
    lines.set(id, line);
  });
  return { value: brands, errors, lines };
}

/** Aba "Coleções": ID, Nome, Etiqueta, Versões (IDs). ID vazio vem do nome. */
export function parseCollectionsTab(rows: string[][]): SheetResult<Collection[]> {
  const header = rows[0] ?? [];
  const nameColumn = findColumn(header, 'nome');
  if (nameColumn < 0) return { value: [], errors: ['Coleções: falta a coluna "Nome"'], lines: new Map() };
  const idColumn = findColumn(header, 'id');
  const tagColumn = findColumn(header, 'etiqueta', 'tag');
  const versionsColumn = findColumn(header, 'versoes', 'versao');

  const errors: string[] = [];
  const collections: Collection[] = [];
  const lines = new Map<string, number>();
  forEachRow(rows, (row, line) => {
    const name = cellAt(row, nameColumn);
    if (name === '') {
      errors.push(`Coleções, linha ${line}: falta "Nome"`);
      return;
    }
    const collection: Collection = { id: cellAt(row, idColumn) || slugify(name), name };
    const tag = slugify(cellAt(row, tagColumn));
    if (tag) collection.rule = { tag };
    const generationIds = cellAt(row, versionsColumn).split(/[\s,;]+/).filter(Boolean);
    if (generationIds.length > 0) collection.generationIds = generationIds;
    collections.push(collection);
    lines.set(collection.id, line);
  });
  return { value: collections, errors, lines };
}
