import type {
  Brand,
  CarModel,
  Catalog,
  Collection,
  Generation,
  GenerationRef,
} from '../domain/types';
import { assembleCatalog } from './assemble';
import { brandFiles, collectionsFile } from './data';

export const SEARCH_LIMIT = 30;

const catalog = assembleCatalog(brandFiles, collectionsFile);

/** Catálogo do app: um arquivo por marca em `data/brands/`, gerados por `npm run catalog:import`. */
export function getCatalog(): Catalog {
  return catalog;
}

/** Minúsculas, sem acentos e sem espaços nas pontas. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getBrands(catalog: Catalog): Brand[] {
  return [...catalog.brands].sort((a, b) => {
    const [na, nb] = [normalizeText(a.name), normalizeText(b.name)];
    return na < nb ? -1 : na > nb ? 1 : 0;
  });
}

export function getModelsByBrand(catalog: Catalog, brandId: string): CarModel[] {
  return catalog.models.filter((model) => model.brandId === brandId);
}

export function getGenerationsForBrand(catalog: Catalog, brandId: string): Generation[] {
  return getModelsByBrand(catalog, brandId).flatMap((model) => model.generations);
}

function allGenerationRefs(catalog: Catalog): GenerationRef[] {
  const brandsById = new Map(catalog.brands.map((brand) => [brand.id, brand]));
  const refs: GenerationRef[] = [];
  for (const model of catalog.models) {
    const brand = brandsById.get(model.brandId);
    if (!brand) continue;
    for (const generation of model.generations) refs.push({ generation, model, brand });
  }
  return refs;
}

export function getGenerationRef(catalog: Catalog, generationId: string): GenerationRef | undefined {
  return allGenerationRefs(catalog).find((ref) => ref.generation.id === generationId);
}

/** Gerações da coleção: as da etiqueta `rule.tag` (na ordem do catálogo) mais as de `generationIds`, sem repetir. */
export function getGenerationsForCollection(catalog: Catalog, collectionId: string): Generation[] {
  const collection = catalog.collections.find((c) => c.id === collectionId);
  if (!collection) return [];

  const all = allGenerationRefs(catalog).map((ref) => ref.generation);
  const byId = new Map(all.map((generation) => [generation.id, generation]));
  const result: Generation[] = [];
  const seen = new Set<string>();

  const add = (generation: Generation | undefined) => {
    if (!generation || seen.has(generation.id)) return;
    seen.add(generation.id);
    result.push(generation);
  };

  const tag = collection.rule?.tag;
  if (tag) for (const generation of all) if (generation.tags.includes(tag)) add(generation);
  for (const id of collection.generationIds ?? []) add(byId.get(id));

  return result;
}

export function getCollectionsForGeneration(catalog: Catalog, generationId: string): Collection[] {
  return catalog.collections.filter((collection) =>
    getGenerationsForCollection(catalog, collection.id).some((g) => g.id === generationId),
  );
}

/** Busca por marca, modelo ou geração: todos os termos precisam aparecer, sem acentos nem caixa. */
export function searchGenerations(catalog: Catalog, query: string): GenerationRef[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const matches: GenerationRef[] = [];
  for (const ref of allGenerationRefs(catalog)) {
    const haystack = normalizeText(`${ref.brand.name} ${ref.model.name} ${ref.generation.name}`);
    if (terms.every((term) => haystack.includes(term))) {
      matches.push(ref);
      if (matches.length >= SEARCH_LIMIT) break;
    }
  }
  return matches;
}
