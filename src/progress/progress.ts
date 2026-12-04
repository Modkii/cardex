import { compareRarity } from '../domain/rarity';
import type { Catalog, Rarity, Sighting } from '../domain/types';

export interface Progress {
  captured: number;
  total: number;
  /** captured / total; 0 quando total é 0. */
  ratio: number;
}

/** Raridade de cada geração que existe no catálogo, por id. */
function raritiesById(catalog: Catalog): Map<string, Rarity> {
  const map = new Map<string, Rarity>();
  for (const model of catalog.models) {
    for (const generation of model.generations) map.set(generation.id, generation.rarity);
  }
  return map;
}

/** Ids das gerações capturadas que ainda existem no catálogo (fora do catálogo e ids removidos não entram). */
export function capturedGenerationIds(catalog: Catalog, sightings: Sighting[]): Set<string> {
  const known = raritiesById(catalog);
  const captured = new Set<string>();
  for (const sighting of sightings) {
    if (sighting.generationId !== null && known.has(sighting.generationId)) {
      captured.add(sighting.generationId);
    }
  }
  return captured;
}

/** Progresso de um conjunto de gerações (uma marca ou uma coleção): cada geração conta uma vez. */
export function progressFor(generationIds: string[], captured: Set<string>): Progress {
  const ids = new Set(generationIds);
  let count = 0;
  for (const id of ids) if (captured.has(id)) count += 1;
  const total = ids.size;
  return { captured: count, total, ratio: total === 0 ? 0 : count / total };
}

/** Quantas vezes cada geração foi vista ("visto Nx"). Fora do catálogo não entra. */
export function sightingCountByGeneration(sightings: Sighting[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const sighting of sightings) {
    if (sighting.generationId === null) continue;
    counts.set(sighting.generationId, (counts.get(sighting.generationId) ?? 0) + 1);
  }
  return counts;
}

/** Datas ISO 8601 em UTC comparam corretamente como texto. */
function isMoreRecent(a: Sighting, b: Sighting): boolean {
  if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt;
  return a.takenAt > b.takenAt;
}

/** A captura mais rara; em empate, a mais recente. Null se nenhuma captura está no catálogo. */
export function rarestSighting(
  catalog: Catalog,
  sightings: Sighting[],
): { sighting: Sighting; rarity: Rarity } | null {
  const known = raritiesById(catalog);
  let best: { sighting: Sighting; rarity: Rarity } | null = null;
  for (const sighting of sightings) {
    const rarity = sighting.generationId === null ? undefined : known.get(sighting.generationId);
    if (!rarity) continue;
    if (best === null) {
      best = { sighting, rarity };
      continue;
    }
    const cmp = compareRarity(rarity, best.rarity);
    if (cmp > 0 || (cmp === 0 && isMoreRecent(sighting, best.sighting))) best = { sighting, rarity };
  }
  return best;
}

/** "12 / 48", ou "—" quando não há total. */
export function formatProgress(progress: Progress): string {
  return progress.total === 0 ? '—' : `${progress.captured} / ${progress.total}`;
}
