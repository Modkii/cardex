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

function checkIds(kind: string, plural: string, ids: string[], errors: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (!ID_PATTERN.test(id)) errors.push(`ID inválido: "${id}" (${kind})`);
    if (seen.has(id)) errors.push(`ID repetido: "${id}" (${plural})`);
    seen.add(id);
  }
}

function checkGeneration(generation: Generation, brandId: string, errors: string[]) {
  const where = `Versão "${generation.id}"`;
  if (!generation.id.startsWith(`${brandId}-`)) errors.push(`${where}: o ID precisa começar com "${brandId}-"`);
  if (isBlank(generation.name)) errors.push(`${where}: sem nome`);
  if (!isValidYears(generation.years ?? '')) errors.push(`${where}: anos "${generation.years}" fora do formato 1994–1998`);
  if (!RARITY_ORDER.includes(generation.rarity)) errors.push(`${where}: raridade "${generation.rarity}" não existe`);
  for (const tag of generation.tags ?? []) {
    if (!ID_PATTERN.test(tag)) errors.push(`${where}: etiqueta "${tag}" inválida`);
  }
  for (const { key, label, integer } of SPEC_FIELDS) {
    const value = generation.specs?.[key];
    if (value === undefined) continue;
    const ok = Number.isFinite(value) && value > 0 && (!integer || Number.isInteger(value));
    if (!ok) errors.push(`${where}: ${label} precisa ser um número${integer ? ' inteiro' : ''} maior que zero`);
  }
  if ((generation.fact ?? '').length > MAX_FACT_LENGTH) {
    errors.push(`${where}: curiosidade com mais de ${MAX_FACT_LENGTH} caracteres`);
  }
}

/** Confere o catálogo inteiro. Lista vazia = válido; cada erro diz onde está o problema. */
export function validateCatalog(catalog: Catalog): string[] {
  const errors: string[] = [];
  const generations = catalog.models.flatMap((model) => model.generations);

  checkIds('marca', 'marcas', catalog.brands.map((b) => b.id), errors);
  checkIds('modelo', 'modelos', catalog.models.map((m) => m.id), errors);
  checkIds('versão', 'versões', generations.map((g) => g.id), errors);
  checkIds('coleção', 'coleções', catalog.collections.map((c) => c.id), errors);

  const brandIds = new Set(catalog.brands.map((b) => b.id));
  for (const brand of catalog.brands) {
    const where = `Marca "${brand.id}"`;
    if (isBlank(brand.name)) errors.push(`${where}: sem nome`);
    if (!COUNTRY_PATTERN.test(brand.country ?? '')) {
      errors.push(`${where}: país "${brand.country}" precisa ser a sigla de 2 letras maiúsculas (ex.: DE)`);
    }
    if (!catalog.models.some((model) => model.brandId === brand.id)) errors.push(`${where}: sem modelos`);
  }

  for (const model of catalog.models) {
    const where = `Modelo "${model.id}"`;
    if (isBlank(model.name)) errors.push(`${where}: sem nome`);
    if (!brandIds.has(model.brandId)) errors.push(`${where}: marca "${model.brandId}" não existe`);
    if (!model.id.startsWith(`${model.brandId}-`)) errors.push(`${where}: o ID precisa começar com "${model.brandId}-"`);
    if (model.generations.length === 0) errors.push(`${where}: sem versões`);
    for (const generation of model.generations) checkGeneration(generation, model.brandId, errors);
  }

  const generationIds = new Set(generations.map((g) => g.id));
  const tags = new Set(generations.flatMap((g) => g.tags ?? []));
  for (const collection of catalog.collections) {
    const where = `Coleção "${collection.id}"`;
    if (isBlank(collection.name)) errors.push(`${where}: sem nome`);
    const curated = collection.generationIds ?? [];
    if (!collection.rule && curated.length === 0) errors.push(`${where}: sem regra (falta a etiqueta ou a lista de versões)`);
    if (collection.rule && !tags.has(collection.rule.tag)) {
      errors.push(`${where}: etiqueta "${collection.rule.tag}" não existe em nenhuma versão`);
    }
    for (const id of curated) {
      if (!generationIds.has(id)) errors.push(`${where}: versão "${id}" não existe`);
    }
  }

  return errors;
}
