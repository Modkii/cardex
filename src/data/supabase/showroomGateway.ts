import type { SupabaseClient } from '@supabase/supabase-js';

import type { ShowroomGateway } from './SupabaseShowroomStore';

function fail(action: string, error: { message?: string }): never {
  throw new Error(`Supabase: ${action}: ${error.message ?? 'erro desconhecido'}`, { cause: error });
}

/** Adaptador fino do supabase-js para a showroom: ela fica nos dados do usuário no Supabase Auth. */
export function createShowroomGateway(client: SupabaseClient): ShowroomGateway {
  return {
    async readShowroom() {
      const { data, error } = await client.auth.getUser();
      if (error) fail('ler a showroom', error);
      const showroom: unknown = data.user?.user_metadata?.showroom;
      return showroom ?? null;
    },

    async saveShowroom(slots) {
      // Nos dados do usuário, as outras chaves (nome, foto de perfil) ficam como estão.
      const { error } = await client.auth.updateUser({ data: { showroom: slots } });
      if (error) fail('guardar a showroom', error);
    },
  };
}
