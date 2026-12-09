/**
 * Busca da aba Coleção: marcas e carros de uma vez, por relevância.
 *
 * A regra de casar é a de `searchGenerations` (todos os termos precisam
 * aparecer, sem acento nem caixa). A diferença é a ordem: quem tem os termos
 * no começo de uma palavra vem antes de quem só os tem como pedaço de outra
 * ("rs" casa com "Porsche", mas quem procura "gt3 rs" quer o RS primeiro).
 */
import type { Brand, Catalog, GenerationRef } from '../domain/types';
import { SEARCH_LIMIT, allGenerationRefs, getBrands } from './catalog';
import { normalizeText } from './text';

export interface CatalogSearchResult {
  brands: Brand[];
  /** Carros encontrados, já cortados no limite. */
  generations: GenerationRef[];
  /** Quantos carros casaram antes do corte. */
  totalGenerations: number;
}

const EMPTY: CatalogSearchResult = { brands: [], generations: [], totalGenerations: 0 };

/** Quantos termos começam alguma palavra do texto. */
function wordStartHits(text: string, terms: string[]): number {
  const words = text.split(/[^a-z0-9]+/).filter(Boolean);
  let hits = 0;
  for (const term of terms) if (words.some((word) => word.startsWith(term))) hits += 1;
  return hits;
}

export function searchCatalog(catalog: Catalog, query: string, limit: number = SEARCH_LIMIT): CatalogSearchResult {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return { ...EMPTY };

  const brands = getBrands(catalog).filter((brand) => {
    const name = normalizeText(brand.name);
    return terms.every((term) => name.includes(term));
  });

  const scored: { ref: GenerationRef; hits: number; order: number }[] = [];
  let order = 0;
  for (const ref of allGenerationRefs(catalog)) {
    const text = normalizeText(`${ref.brand.name} ${ref.model.name} ${ref.generation.name}`);
    if (terms.every((term) => text.includes(term))) scored.push({ ref, hits: wordStartHits(text, terms), order });
    order += 1;
  }
  scored.sort((a, b) => b.hits - a.hits || a.order - b.order);

  return {
    brands,
    generations: scored.slice(0, Math.max(0, limit)).map((item) => item.ref),
    totalGenerations: scored.length,
  };
}

/** Nome do carro numa linha de resultado: modelo e versão, sem repetir quando são iguais (F40 / F40). */
export function generationTitle(ref: GenerationRef): string {
  return ref.model.name === ref.generation.name ? ref.model.name : `${ref.model.name} ${ref.generation.name}`;
}
