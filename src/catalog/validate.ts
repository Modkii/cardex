import { RARITY_ORDER } from '../domain/rarity';
import type { Catalog, Generation, Specs } from '../domain/types';

/** Minúsculas, números e hífens: `marca-modelo-versao`. */
export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** "1970", "1994–1998" ou "2019–hoje", com meia-risca. */
export const YEARS_PATTERN = /^\d{4}(–(\d{4}|hoje))?$/;
export const MAX_FACT_LENGTH = 200;

const COUNTRY_PATTERN = /^[A-Z]{2}$/;

const SPEC_FIELDS: { key: keyof Specs; label: string; integer: boolean }[] = [
  { key: 'hp', label: 'Potência', integer: true },
  { key: 'zeroTo100', label: '0–100', integer: false },
  { key: 'topSpeedKmh', label: 'Vel. máx.', integer: false },
  { key: 'unitsProduced', label: 'Unidades', integer: true },
];

function isBlank(text: string | undefined): boolean {
  return !text || text.trim() === '';
}

/** Anos no formato do catálogo, com o fim depois do começo. */
export function isValidYears(years: string): boolean {
  if (!YEARS_PATTERN.test(years)) return false;
  const [start, end] = years.split('–');
  return end === undefined || end === 'hoje' || Number(end) >= Number(start);
}

/** Um problema do catálogo e de quem ele é: a importação usa para achar a linha do CSV. */
export interface CatalogProblem {
  kind: 'brand' | 'model' | 'generation' | 'collection';
  id: string;
  /** O texto completo do erro, já dizendo qual marca, modelo, versão ou coleção. */
  message: string;
}

type Report = (kind: CatalogProblem['kind'], id: string, message: string) => void;

function checkIds(kind: CatalogProblem['kind'], label: string, plural: string, ids: string[], report: Report) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (!ID_PATTERN.test(id)) report(kind, id, `ID inválido: "${id}" (${label})`);
    if (seen.has(id)) report(kind, id, `ID repetido: "${id}" (${plural})`);
    seen.add(id);
  }
}

function checkGeneration(generation: Generation, brandId: string, report: Report) {
  const add = (text: string) => report('generation', generation.id, `Versão "${generation.id}": ${text}`);
  if (!generation.id.startsWith(`${brandId}-`)) add(`o ID precisa começar com "${brandId}-"`);
  if (isBlank(generation.name)) add('sem nome');
  if (!isValidYears(generation.years ?? '')) add(`anos "${generation.years}" fora do formato 1994–1998`);
  if (!RARITY_ORDER.includes(generation.rarity)) add(`raridade "${generation.rarity}" não existe`);
  for (const tag of generation.tags ?? []) {
    if (!ID_PATTERN.test(tag)) add(`etiqueta "${tag}" inválida`);
  }
  for (const { key, label, integer } of SPEC_FIELDS) {
    const value = generation.specs?.[key];
    if (value === undefined) continue;
    const ok = Number.isFinite(value) && value > 0 && (!integer || Number.isInteger(value));
    if (!ok) add(`${label} precisa ser um número${integer ? ' inteiro' : ''} maior que zero`);
  }
  if ((generation.fact ?? '').length > MAX_FACT_LENGTH) add(`curiosidade com mais de ${MAX_FACT_LENGTH} caracteres`);
}

/**
 * IDs antigos (de versões juntadas noutra): no formato de ID, de nenhuma versão
 * atual e em uma versão só, para cada captura antiga ter um único card.
 * Podem ser de outra marca, porque uma versão pode mudar de marca.
 */
function checkFormerIds(generations: Generation[], report: Report) {
  const current = new Set(generations.map((g) => g.id));
  const owner = new Map<string, string>();
  for (const generation of generations) {
    const add = (text: string) => report('generation', generation.id, `Versão "${generation.id}": ${text}`);
    for (const id of generation.formerIds ?? []) {
      if (!ID_PATTERN.test(id)) add(`ID antigo inválido: "${id}"`);
      else if (current.has(id)) add(`ID antigo "${id}" ainda é de uma versão do catálogo`);
      const first = owner.get(id);
      if (first !== undefined && first !== generation.id) add(`ID antigo "${id}" está em duas versões: "${first}" e "${generation.id}"`);
      else owner.set(id, generation.id);
    }
  }
}

/** Confere o catálogo inteiro e diz de quem é cada problema. Lista vazia = válido. */
export function findCatalogProblems(catalog: Catalog): CatalogProblem[] {
  const problems: CatalogProblem[] = [];
  const report: Report = (kind, id, message) => problems.push({ kind, id, message });
  const generations = catalog.models.flatMap((model) => model.generations);

  checkIds('brand', 'marca', 'marcas', catalog.brands.map((b) => b.id), report);
  checkIds('model', 'modelo', 'modelos', catalog.models.map((m) => m.id), report);
  checkIds('generation', 'versão', 'versões', generations.map((g) => g.id), report);
  checkIds('collection', 'coleção', 'coleções', catalog.collections.map((c) => c.id), report);

  checkFormerIds(generations, report);

  const brandIds = new Set(catalog.brands.map((b) => b.id));
  for (const brand of catalog.brands) {
    const add = (text: string) => report('brand', brand.id, `Marca "${brand.id}": ${text}`);
    if (isBlank(brand.name)) add('sem nome');
    if (!COUNTRY_PATTERN.test(brand.country ?? '')) {
      add(`país "${brand.country}" precisa ser a sigla de 2 letras maiúsculas (ex.: DE)`);
    }
    if (!catalog.models.some((model) => model.brandId === brand.id)) add('sem modelos');
  }

  for (const model of catalog.models) {
    const add = (text: string) => report('model', model.id, `Modelo "${model.id}": ${text}`);
    if (isBlank(model.name)) add('sem nome');
    if (!brandIds.has(model.brandId)) add(`marca "${model.brandId}" não existe`);
    if (!model.id.startsWith(`${model.brandId}-`)) add(`o ID precisa começar com "${model.brandId}-"`);
    if (model.generations.length === 0) add('sem versões');
    for (const generation of model.generations) checkGeneration(generation, model.brandId, report);
  }

  const generationIds = new Set(generations.map((g) => g.id));
  const tags = new Set(generations.flatMap((g) => g.tags ?? []));
  for (const collection of catalog.collections) {
    const add = (text: string) => report('collection', collection.id, `Coleção "${collection.id}": ${text}`);
    if (isBlank(collection.name)) add('sem nome');
    const curated = collection.generationIds ?? [];
    if (!collection.rule && curated.length === 0) add('sem regra (falta a etiqueta ou a lista de versões)');
    if (collection.rule && !tags.has(collection.rule.tag)) add(`etiqueta "${collection.rule.tag}" não existe em nenhuma versão`);
    for (const id of curated) {
      if (!generationIds.has(id)) add(`versão "${id}" não existe`);
    }
  }

  return problems;
}

/** Confere o catálogo inteiro. Lista vazia = válido; cada erro diz onde está o problema. */
export function validateCatalog(catalog: Catalog): string[] {
  return findCatalogProblems(catalog).map((problem) => problem.message);
}
