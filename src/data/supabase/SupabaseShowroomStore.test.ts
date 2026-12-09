import { emptyShowroom } from '../../showroom/showroom';
import { SupabaseShowroomStore, type ShowroomGateway } from './SupabaseShowroomStore';

function fakeGateway(saved: unknown = undefined) {
  const gateway: ShowroomGateway & { saved: unknown } = {
    saved,
    readShowroom: jest.fn(async () => gateway.saved),
    saveShowroom: jest.fn(async (slots: (string | null)[]) => {
      gateway.saved = slots;
    }),
  };
  return gateway;
}

describe('SupabaseShowroomStore', () => {
  test('sem showroom nos dados do usuário, vem vazia', async () => {
    expect(await new SupabaseShowroomStore(fakeGateway()).get('u1')).toEqual(emptyShowroom());
  });

  test('set guarda os 15 espaços nos dados do usuário e get lê de volta', async () => {
    const gateway = fakeGateway();
    const store = new SupabaseShowroomStore(gateway);
    const slots = emptyShowroom();
    slots[0] = 'ferrari-f40-f40';
    await store.set('u1', slots);
    expect(gateway.saveShowroom).toHaveBeenCalledWith(slots);
    expect(await store.get('u1')).toEqual(slots);
  });

  test('o que veio estranho dos dados do usuário é arrumado na leitura', async () => {
    const store = new SupabaseShowroomStore(fakeGateway(['a', 7, 'a']));
    const expected = emptyShowroom();
    expected[0] = 'a';
    expect(await store.get('u1')).toEqual(expected);
  });

  test('erro do Supabase ao ler ou guardar chega a quem chamou', async () => {
    const gateway = fakeGateway();
    gateway.readShowroom = jest.fn(async () => {
      throw new Error('Supabase: ler a showroom: offline');
    });
    gateway.saveShowroom = jest.fn(async () => {
      throw new Error('Supabase: guardar a showroom: JWT expired');
    });
    const store = new SupabaseShowroomStore(gateway);
    await expect(store.get('u1')).rejects.toThrow('ler a showroom');
    await expect(store.set('u1', emptyShowroom())).rejects.toThrow('guardar a showroom');
  });
});
