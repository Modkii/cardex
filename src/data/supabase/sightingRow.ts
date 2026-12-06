import type { Sighting } from '../../domain/types';

/** Linha da tabela `public.sightings`. */
export interface SightingRow {
  id: string;
  user_id: string;
  generation_id: string | null;
  custom_name: string | null;
  photo_path: string;
  taken_at: string;
  source: 'camera' | 'gallery';
  lat: number | null;
  lng: number | null;
  created_at: string;
}

/** O que o app envia ao criar; `created_at` é preenchido pelo banco. */
export type NewSightingRow = Omit<SightingRow, 'created_at'>;

export const SIGHTING_COLUMNS = 'id,user_id,generation_id,custom_name,photo_path,taken_at,source,lat,lng,created_at';

/** Caminho da foto no bucket: a pasta é o id do usuário (é o que o RLS confere). */
export function photoPathFor(userId: string, id: string): string {
  return `${userId}/${id}.jpg`;
}

/**
 * O Postgres devolve `2026-12-06T10:00:00.123456+00:00`; o app usa o formato do `toISOString()`.
 * Os microssegundos são cortados antes porque nem todo motor JS aceita mais de 3 casas.
 */
function toIso(timestamp: string): string {
  const date = new Date(timestamp.replace(/(\.\d{3})\d+/, '$1'));
  return Number.isNaN(date.getTime()) ? timestamp : date.toISOString();
}

export function rowToSighting(row: SightingRow, photoUri: string): Sighting {
  return {
    id: row.id,
    userId: row.user_id,
    generationId: row.generation_id,
    customName: row.custom_name,
    photoUri,
    takenAt: toIso(row.taken_at),
    source: row.source,
    lat: row.lat,
    lng: row.lng,
    createdAt: toIso(row.created_at),
  };
}
