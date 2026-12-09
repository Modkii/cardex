import AsyncStorage from '@react-native-async-storage/async-storage';
import { LocalProfilePhotoStore } from './LocalProfilePhotoStore';

function makeStore(startAt = 1000) {
  let clock = startAt;
  const storePhoto = jest.fn(async (_sourceUri: string, fileName: string) => `avatars/${fileName}`);
  const deletePhoto = jest.fn(async (_path: string) => undefined);
  const store = new LocalProfilePhotoStore({
    storePhoto,
    deletePhoto,
    documentUri: () => 'file:///doc/',
    now: () => new Date(clock++),
  });
  return { store, storePhoto, deletePhoto };
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('LocalProfilePhotoStore', () => {
  test('sem foto salva devolve null', async () => {
    const { store } = makeStore();
    expect(await store.get('u1')).toBeNull();
  });

  test('set guarda a foto e get devolve a mesma URI, dentro da pasta de documentos atual', async () => {
    const { store, storePhoto } = makeStore();
    const uri = await store.set('u1', 'file:///tmp/pick.jpg');
    expect(storePhoto).toHaveBeenCalledWith('file:///tmp/pick.jpg', 'u1-1000.jpg');
    expect(uri).toBe('file:///doc/avatars/u1-1000.jpg');
    expect(await store.get('u1')).toBe(uri);
  });

  test('a foto continua lá para outra instância (o app reabriu)', async () => {
    await makeStore().store.set('u1', 'file:///tmp/pick.jpg');
    expect(await makeStore().store.get('u1')).toBe('file:///doc/avatars/u1-1000.jpg');
  });

  test('trocar a foto apaga o arquivo antigo e muda o nome (para o cache da imagem não mostrar a velha)', async () => {
    const { store, deletePhoto } = makeStore();
    await store.set('u1', 'file:///tmp/a.jpg');
    const second = await store.set('u1', 'file:///tmp/b.jpg');
    expect(second).toBe('file:///doc/avatars/u1-1001.jpg');
    expect(deletePhoto).toHaveBeenCalledWith('avatars/u1-1000.jpg');
    expect(await store.get('u1')).toBe(second);
  });

  test('remove apaga o arquivo e a referência', async () => {
    const { store, deletePhoto } = makeStore();
    await store.set('u1', 'file:///tmp/a.jpg');
    await store.remove('u1');
    expect(deletePhoto).toHaveBeenCalledWith('avatars/u1-1000.jpg');
    expect(await store.get('u1')).toBeNull();
  });

  test('cada usuário tem a sua foto', async () => {
    const { store } = makeStore();
    await store.set('u1', 'file:///tmp/a.jpg');
    expect(await store.get('u2')).toBeNull();
  });

  test('se guardar o arquivo falha, a foto anterior continua valendo', async () => {
    const { store, storePhoto, deletePhoto } = makeStore();
    const first = await store.set('u1', 'file:///tmp/a.jpg');
    storePhoto.mockRejectedValueOnce(new Error('disco cheio'));
    await expect(store.set('u1', 'file:///tmp/b.jpg')).rejects.toThrow('disco cheio');
    expect(deletePhoto).not.toHaveBeenCalled();
    expect(await store.get('u1')).toBe(first);
  });

  test('falha ao apagar o arquivo antigo não impede a troca', async () => {
    const { store, deletePhoto } = makeStore();
    await store.set('u1', 'file:///tmp/a.jpg');
    deletePhoto.mockRejectedValueOnce(new Error('sumiu'));
    await expect(store.set('u1', 'file:///tmp/b.jpg')).resolves.toBe('file:///doc/avatars/u1-1001.jpg');
  });
});
