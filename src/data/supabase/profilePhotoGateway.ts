import type { SupabaseClient } from '@supabase/supabase-js';
import { SIGHTINGS_BUCKET } from './sightingsGateway';
import type { ProfilePhotoGateway } from './SupabaseProfilePhotoStore';

function fail(action: string, error: { message?: string }): never {
  throw new Error(`Supabase: ${action}: ${error.message ?? 'erro desconhecido'}`, { cause: error });
}

/** Adaptador fino do supabase-js para a foto de perfil. As políticas do bucket limitam cada usuário à própria pasta. */
export function createProfilePhotoGateway(client: SupabaseClient): ProfilePhotoGateway {
  const bucket = () => client.storage.from(SIGHTINGS_BUCKET);

  return {
    async list(folder, prefix) {
      const { data, error } = await bucket().list(folder, { search: prefix });
      if (error) fail('procurar a foto de perfil', error);
      return (data ?? []).map((item) => item.name).filter((name) => name.startsWith(prefix));
    },

    async upload(path, bytes) {
      const { error } = await bucket().upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
      if (error) fail('enviar a foto de perfil', error);
    },

    async remove(paths) {
      const { error } = await bucket().remove(paths);
      if (error) fail('apagar a foto de perfil', error);
    },

    async signUrl(path, expiresInSeconds) {
      const { data, error } = await bucket().createSignedUrl(path, expiresInSeconds);
      if (error || !data?.signedUrl) fail('assinar a foto de perfil', error ?? {});
      return data.signedUrl;
    },
  };
}
