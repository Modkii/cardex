import type {
  Brand,
  CarModel,
  Catalog,
  Collection,
  Generation,
  GenerationRef,
  Sighting,
} from '../domain/types';
import { assembleCatalog } from './assemble';
import { brandFiles, collectionsFile } from './data';
import { normalizeText } from './text';

export { normalizeText };

export const SEARCH_LIMIT = 30;

const catalog = assembleCatalog(brandFiles, collectionsFile);

/** Catálogo do app: um arquivo por marca em `data/brands/`, gerados por `npm run catalog:import`. */
export function getCatalog(): Catalog {
  return catalog;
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

export function allGenerationRefs(catalog: Catalog): GenerationRef[] {
  const brandsById = new Map(catalog.brands.map((brand) => [brand.id, brand]));
  const refs: GenerationRef[] = [];
  for (const model of catalog.models) {
    const brand = brandsById.get(model.brandId);
    if (!brand) continue;
    for (const generation of model.generations) refs.push({ generation, model, brand });
  }
  return refs;
}

interface CatalogIndex {
  refsById: Map<string, GenerationRef>;
  /** ID antigo (de versão juntada em outra) → ID da versão que ficou. */
  currentByFormerId: Map<string, string>;
}

/** Um índice por catálogo, montado na primeira consulta (o catálogo não muda depois de montado). */
const indexes = new WeakMap<Catalog, CatalogIndex>();

function catalogIndex(catalog: Catalog): CatalogIndex {
  let index = indexes.get(catalog);
  if (!index) {
    const refsById = new Map<string, GenerationRef>();
    const currentByFormerId = new Map<string, string>();
    for (const ref of allGenerationRefs(catalog)) {
      refsById.set(ref.generation.id, ref);
      for (const formerId of ref.generation.formerIds ?? []) currentByFormerId.set(formerId, ref.generation.id);
    }
    index = { refsById, currentByFormerId };
    indexes.set(catalog, index);
  }
  return index;
}

/**
 * ID da versão de hoje: o próprio ID, ou o da versão em que ele foi juntado
 * (coluna "IDs antigos" do CSV). `undefined` se não existe nem existiu.
 */
export function currentGenerationId(catalog: Catalog, generationId: string): string | undefined {
  const { refsById, currentByFormerId } = catalogIndex(catalog);
  return refsById.has(generationId) ? generationId : currentByFormerId.get(generationId);
}

/** A versão, o modelo e a marca. Um ID antigo devolve a versão em que ele foi juntado. */
export function getGenerationRef(catalog: Catalog, generationId: string): GenerationRef | undefined {
  const id = currentGenerationId(catalog, generationId);
  return id === undefined ? undefined : catalogIndex(catalog).refsById.get(id);
}

/** As capturas com o ID de hoje de cada versão (captura de versão juntada em outra passa a ser dela). */
export function withCurrentGenerationIds(catalog: Catalog, sightings: Sighting[]): Sighting[] {
  return sightings.map((sighting) => {
    if (sighting.generationId === null) return sighting;
    const id = currentGenerationId(catalog, sighting.generationId);
    return id === undefined || id === sighting.generationId ? sighting : { ...sighting, generationId: id };
  });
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

/** Como uma versão casou com a busca: pelo nome (marca, modelo e versão) ou só pelos IDs. */
export interface GenerationMatch {
  by: 'name' | 'id';
  /** O texto em que os termos foram achados, já sem acentos nem caixa. */
  text: string;
}

/**
 * Os IDs da versão (o atual e os das versões juntadas nela), com os hífens virando espaços.
 * É por eles que quem procura "gt3 rs" acha o card do 992, que juntou o GT3 RS.
 */
function idText(generation: Generation): string {
  return [generation.id, ...(generation.formerIds ?? [])].join(' ').replace(/-/g, ' ');
}

/** Se a versão casa com os termos (todos precisam aparecer), e por onde. */
export function matchGeneration(ref: GenerationRef, terms: string[]): GenerationMatch | null {
  const name = normalizeText(`${ref.brand.name} ${ref.model.name} ${ref.generation.name}`);
  if (terms.every((term) => name.includes(term))) return { by: 'name', text: name };
  const withIds = `${name} ${idText(ref.generation)}`;
  if (terms.every((term) => withIds.includes(term))) return { by: 'id', text: withIds };
  return null;
}

/**
 * Busca por marca, modelo ou versão: todos os termos precisam aparecer, sem acentos nem caixa.
 * Quem casa pelo nome vem antes de quem casa só pelos IDs (o da versão e os das versões juntadas nela).
 */
export function searchGenerations(catalog: Catalog, query: string): GenerationRef[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const byName: GenerationRef[] = [];
  const byId: GenerationRef[] = [];
  for (const ref of allGenerationRefs(catalog)) {
    const match = matchGeneration(ref, terms);
    if (match?.by === 'name') {
      byName.push(ref);
      if (byName.length >= SEARCH_LIMIT) break;
    } else if (match) {
      byId.push(ref);
    }
  }
  return [...byName, ...byId].slice(0, SEARCH_LIMIT);
}
