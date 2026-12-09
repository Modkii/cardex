import type { SupabaseClient } from '@supabase/supabase-js';
import { DeleteRefusedError } from '../SightingsRepository';
import { SIGHTING_COLUMNS, type NewSightingRow, type SightingRow } from './sightingRow';
import type { SightingsGateway } from './SupabaseSightingsRepository';

export const SIGHTINGS_TABLE = 'sightings';
export const SIGHTINGS_BUCKET = 'sightings';

/** Código do Postgres para "permissão negada": a tabela não concede a ação a quem está logado. */
const INSUFFICIENT_PRIVILEGE = '42501';

/** O supabase-js devolve `{ error }` em vez de lançar; aqui todo erro vira exceção. */
function fail(action: string, error: { message?: string }): never {
  throw new Error(`Supabase: ${action}: ${error.message ?? 'erro desconhecido'}`, { cause: error });
}

/** Adaptador fino do supabase-js. O RLS do banco é quem garante que cada usuário só mexe no que é seu. */
export function createSightingsGateway(client: SupabaseClient): SightingsGateway {
  const table = () => client.from(SIGHTINGS_TABLE);
  const bucket = () => client.storage.from(SIGHTINGS_BUCKET);

  return {
    async selectPage(userId, from, to) {
      const { data, error } = await table()
        .select(SIGHTING_COLUMNS)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to);
      if (error) fail('ler as capturas', error);
      return (data ?? []) as unknown as SightingRow[];
    },

    async insert(row: NewSightingRow) {
      const { data, error } = await table().insert(row).select(SIGHTING_COLUMNS).single();
      if (error) fail('gravar a captura', error);
      return data as unknown as SightingRow;
    },

    async findById(id) {
      const { data, error } = await table().select(SIGHTING_COLUMNS).eq('id', id).maybeSingle();
      if (error) fail('conferir a captura', error);
      return (data ?? null) as unknown as SightingRow | null;
    },

    async deleteRow(id) {
      const { data, error } = await table().delete().eq('id', id).select('id');
      // Sem o `grant delete` (a migration sightings_delete_own não rodou), o banco recusa com erro em vez de não apagar nada.
      if (error && (error as { code?: string }).code === INSUFFICIENT_PRIVILEGE) throw new DeleteRefusedError();
      if (error) fail('apagar a captura', error);
      return (data ?? []).length > 0;
    },

    async upload(path, bytes) {
      const { error } = await bucket().upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
      if (error) fail('enviar a foto', error);
    },

    async remove(path) {
      const { error } = await bucket().remove([path]);
      if (error) fail('apagar a foto', error);
    },

    async signUrls(paths, expiresInSeconds) {
      const { data, error } = await bucket().createSignedUrls(paths, expiresInSeconds);
      if (error) fail('assinar as fotos', error);
      const urls = new Map<string, string>();
      for (const item of data ?? []) {
        if (item.path && item.signedUrl && !item.error) urls.set(item.path, item.signedUrl);
      }
      return urls;
    },
  };
}
