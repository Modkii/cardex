import { SupabaseProfilePhotoStore, type ProfilePhotoGateway } from './SupabaseProfilePhotoStore';

function makeStore(existing: string[] = [], savedPath: string | null = null) {
  const files = new Set(existing);
  // O caminho da foto guardado nos dados do usuário no Supabase.
  const profile = { avatarPath: savedPath };
  const gateway: jest.Mocked<ProfilePhotoGateway> = {
    readAvatarPath: jest.fn(async () => profile.avatarPath),
    saveAvatarPath: jest.fn(async (path: string | null) => {
      profile.avatarPath = path;
    }),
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
  return { store, gateway, files, profile };
}

describe('SupabaseProfilePhotoStore', () => {
  test('get assina a foto cujo caminho está guardado no Supabase, sem listar a pasta', async () => {
    const { store, gateway } = makeStore(['u1/avatar-0000000002000.jpg'], 'u1/avatar-0000000002000.jpg');
    expect(await store.get('u1')).toBe('https://x.supabase.co/sign/u1/avatar-0000000002000.jpg?token=t');
    expect(gateway.list).not.toHaveBeenCalled();
  });

  test('um caminho guardado que aponta para a pasta de outra pessoa é ignorado', async () => {
    const { store, gateway } = makeStore([], 'u2/avatar-0000000001000.jpg');
    expect(await store.get('u1')).toBeNull();
    expect(gateway.signUrl).not.toHaveBeenCalled();
  });

  test('foto enviada antes de o caminho ir para o Supabase: acha pela pasta e guarda o caminho', async () => {
    const { store, profile } = makeStore(['u1/avatar-0000000001000.jpg']);
    expect(await store.get('u1')).toBe('https://x.supabase.co/sign/u1/avatar-0000000001000.jpg?token=t');
    expect(profile.avatarPath).toBe('u1/avatar-0000000001000.jpg');
  });

  test('se a leitura falha, get falha (a tela avisa em vez de mostrar o avatar padrão calada)', async () => {
    const { store, gateway } = makeStore();
    gateway.readAvatarPath.mockRejectedValueOnce(new Error('sem rede'));
    await expect(store.get('u1')).rejects.toThrow('sem rede');
  });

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

  test('set guarda o caminho da foto nova nos dados do usuário no Supabase', async () => {
    const { store, profile } = makeStore();
    await store.set('u1', 'file:///tmp/pick.jpg');
    expect(profile.avatarPath).toBe('u1/avatar-0000000005000.jpg');
    // Reabrir o app acha a mesma foto.
    expect(await store.get('u1')).toBe('https://x.supabase.co/sign/u1/avatar-0000000005000.jpg?token=t');
  });

  test('se o caminho não pode ser guardado, a foto enviada é apagada e a anterior continua valendo', async () => {
    const { store, gateway, files, profile } = makeStore(['u1/avatar-0000000001000.jpg'], 'u1/avatar-0000000001000.jpg');
    gateway.saveAvatarPath.mockRejectedValueOnce(new Error('sem rede'));
    await expect(store.set('u1', 'file:///tmp/pick.jpg')).rejects.toThrow('sem rede');
    expect([...files]).toEqual(['u1/avatar-0000000001000.jpg']);
    expect(profile.avatarPath).toBe('u1/avatar-0000000001000.jpg');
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

  test('remove tira o caminho dos dados do usuário', async () => {
    const { store, profile } = makeStore(['u1/avatar-0000000001000.jpg'], 'u1/avatar-0000000001000.jpg');
    await store.remove('u1');
    expect(profile.avatarPath).toBeNull();
    expect(await store.get('u1')).toBeNull();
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
