import { SupabaseProfilePhotoStore, type ProfilePhotoGateway } from './SupabaseProfilePhotoStore';

function makeStore(existing: string[] = []) {
  const files = new Set(existing);
  const gateway: jest.Mocked<ProfilePhotoGateway> = {
    list: jest.fn(async (folder: string, prefix: string) =>
      [...files].filter((path) => path.startsWith(`${folder}/${prefix}`)).map((path) => path.slice(folder.length + 1)),
    ),
    upload: jest.fn(async (path: string, _bytes: ArrayBuffer) => {
      files.add(path);
    }),
    remove: jest.fn(async (paths: string[]) => {
      for (const path of paths) files.delete(path);
    }),
    signUrl: jest.fn(async (path: string, _expiresInSeconds: number) => `https://x.supabase.co/sign/${path}?token=t`),
  };
  let clock = 5000;
  const store = new SupabaseProfilePhotoStore(gateway, {
    preparePhoto: jest.fn(async (uri: string) => ({ uri: `${uri}.small` })),
    readPhoto: jest.fn(async () => new ArrayBuffer(4)),
    now: () => new Date(clock++),
  });
  return { store, gateway, files };
}

describe('SupabaseProfilePhotoStore', () => {
  test('sem arquivo de avatar devolve null', async () => {
    const { store, gateway } = makeStore(['u1/abc.jpg']);
    expect(await store.get('u1')).toBeNull();
    expect(gateway.list).toHaveBeenCalledWith('u1', 'avatar-');
    expect(gateway.signUrl).not.toHaveBeenCalled();
  });

  test('get assina a URL do avatar mais novo', async () => {
    const { store } = makeStore(['u1/avatar-0000000001000.jpg', 'u1/avatar-0000000002000.jpg']);
    expect(await store.get('u1')).toBe('https://x.supabase.co/sign/u1/avatar-0000000002000.jpg?token=t');
  });

  test('set envia a foto reduzida para a pasta do usuário e mostra o arquivo local', async () => {
    const { store, gateway } = makeStore();
    const uri = await store.set('u1', 'file:///tmp/pick.jpg');
    expect(gateway.upload).toHaveBeenCalledWith('u1/avatar-0000000005000.jpg', expect.any(ArrayBuffer));
    // A foto preparada ainda está no aparelho: mostrar ela evita baixar o que acabou de subir.
    expect(uri).toBe('file:///tmp/pick.jpg.small');
  });

  test('set apaga os avatares antigos depois de enviar o novo', async () => {
    const { store, gateway, files } = makeStore(['u1/avatar-0000000001000.jpg', 'u1/captura.jpg']);
    await store.set('u1', 'file:///tmp/pick.jpg');
    expect(gateway.remove).toHaveBeenCalledWith(['u1/avatar-0000000001000.jpg']);
    expect([...files].sort()).toEqual(['u1/avatar-0000000005000.jpg', 'u1/captura.jpg']);
  });

  test('se o envio falha, o avatar antigo fica', async () => {
    const { store, gateway, files } = makeStore(['u1/avatar-0000000001000.jpg']);
    gateway.upload.mockRejectedValueOnce(new Error('sem rede'));
    await expect(store.set('u1', 'file:///tmp/pick.jpg')).rejects.toThrow('sem rede');
    expect(gateway.remove).not.toHaveBeenCalled();
    expect([...files]).toEqual(['u1/avatar-0000000001000.jpg']);
  });

  test('remove apaga todos os avatares do usuário e só eles', async () => {
    const { store, files } = makeStore(['u1/avatar-0000000001000.jpg', 'u1/avatar-0000000002000.jpg', 'u1/captura.jpg', 'u2/avatar-0000000001000.jpg']);
    await store.remove('u1');
    expect([...files].sort()).toEqual(['u1/captura.jpg', 'u2/avatar-0000000001000.jpg']);
  });

  test('remove sem avatar não chama o servidor para apagar', async () => {
    const { store, gateway } = makeStore();
    await store.remove('u1');
    expect(gateway.remove).not.toHaveBeenCalled();
  });
});
