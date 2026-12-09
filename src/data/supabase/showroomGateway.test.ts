import type { SupabaseClient } from '@supabase/supabase-js';

import { createShowroomGateway } from './showroomGateway';

type Answer = { error: { message?: string } | null };

function clientWith(metadata: Record<string, unknown> | null, answers: { read?: Answer; save?: Answer } = {}) {
  const updates: unknown[] = [];
  const client = {
    auth: {
      getUser: async () => ({ data: { user: metadata === null ? null : { user_metadata: metadata } }, error: answers.read?.error ?? null }),
      updateUser: async (attributes: unknown) => {
        updates.push(attributes);
        return { data: { user: null }, error: answers.save?.error ?? null };
      },
    },
  };
  return { client: client as unknown as SupabaseClient, updates };
}

describe('createShowroomGateway', () => {
  test('lê a showroom dos dados do usuário logado', async () => {
    const { client } = clientWith({ name: 'Gabriel', showroom: ['a', null] });
    await expect(createShowroomGateway(client).readShowroom()).resolves.toEqual(['a', null]);
  });

  test('sem showroom guardada (ou sem usuário), devolve null', async () => {
    await expect(createShowroomGateway(clientWith({ name: 'Gabriel' }).client).readShowroom()).resolves.toBeNull();
    await expect(createShowroomGateway(clientWith(null).client).readShowroom()).resolves.toBeNull();
  });

  test('guarda só a chave showroom: o nome e a foto de perfil ficam como estão', async () => {
    const { client, updates } = clientWith({});
    await createShowroomGateway(client).saveShowroom(['a', null]);
    expect(updates).toEqual([{ data: { showroom: ['a', null] } }]);
  });

  test('erros do Supabase viram erro com a ação', async () => {
    const { client } = clientWith({}, { read: { error: { message: 'offline' } }, save: { error: { message: 'JWT expired' } } });
    const gateway = createShowroomGateway(client);
    await expect(gateway.readShowroom()).rejects.toThrow('Supabase: ler a showroom: offline');
    await expect(gateway.saveShowroom([])).rejects.toThrow('Supabase: guardar a showroom: JWT expired');
  });
});
