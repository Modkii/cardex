import type { SupabaseClient } from '@supabase/supabase-js';

import { DeleteRefusedError } from '../SightingsRepository';
import { createSightingsGateway } from './sightingsGateway';

type DeleteAnswer = { data: { id: string }[] | null; error: { code?: string; message?: string } | null };

/** Um cliente de mentira que só sabe apagar linhas, respondendo o que o teste mandar. */
function clientAnswering(answer: DeleteAnswer) {
  const calls: { table: string; column: string; value: string; columns: string }[] = [];
  const client = {
    from: (table: string) => ({
      delete: () => ({
        eq: (column: string, value: string) => ({
          select: async (columns: string) => {
            calls.push({ table, column, value, columns });
            return answer;
          },
        }),
      }),
    }),
    storage: { from: () => ({}) },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

describe('createSightingsGateway · deleteRow', () => {
  test('apaga pelo id na tabela sightings; true quando o banco devolve a linha apagada', async () => {
    const { client, calls } = clientAnswering({ data: [{ id: 's1' }], error: null });
    await expect(createSightingsGateway(client).deleteRow('s1')).resolves.toBe(true);
    expect(calls).toEqual([{ table: 'sightings', column: 'id', value: 's1', columns: 'id' }]);
  });

  test('nenhuma linha apagada → false', async () => {
    const { client } = clientAnswering({ data: [], error: null });
    await expect(createSightingsGateway(client).deleteRow('s1')).resolves.toBe(false);
  });

  test('sem a permissão de apagar na tabela (o SQL ainda não rodou), o banco responde 42501: vira DeleteRefusedError', async () => {
    const { client } = clientAnswering({ data: null, error: { code: '42501', message: 'permission denied for table sightings' } });
    await expect(createSightingsGateway(client).deleteRow('s1')).rejects.toBeInstanceOf(DeleteRefusedError);
  });

  test('outro erro sobe com a mensagem do Supabase', async () => {
    const { client } = clientAnswering({ data: null, error: { code: 'PGRST301', message: 'JWT expired' } });
    await expect(createSightingsGateway(client).deleteRow('s1')).rejects.toThrow('Supabase: apagar a captura: JWT expired');
  });
});
