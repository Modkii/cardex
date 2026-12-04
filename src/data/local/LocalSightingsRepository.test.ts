import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import path from 'path';
import type { NewSighting } from '../../domain/types';
import { preparePhoto } from '../photo';
import { LocalSightingsRepository, storePhotoLocally } from './LocalSightingsRepository';

jest.mock('../photo', () => ({
  ...jest.requireActual<typeof import('../photo')>('../photo'),
  preparePhoto: jest.fn(),
}));

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function input(generationId: string | null, customName: string | null = null): NewSighting {
  return {
    generationId,
    customName,
    sourcePhotoUri: 'file:///tmp/original.jpg',
    takenAt: '2026-01-05T12:00:00.000Z',
    source: 'camera',
    lat: null,
    lng: null,
  };
}

/** Relógio de teste: cada chamada avança um segundo. */
function ticking() {
  let seconds = 0;
  return () => new Date(Date.UTC(2026, 0, 1, 10, 0, seconds++));
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('LocalSightingsRepository', () => {
  const storePhoto = jest.fn(async (_source: string, id: string) => `file:///doc/sightings/${id}.jpg`);

  beforeEach(() => storePhoto.mockClear());

  test('add + list: mais recente primeiro, isolado por usuário', async () => {
    const repo = new LocalSightingsRepository({ storePhoto, now: ticking() });

    const first = await repo.add('u1', input('porsche-911-993'));
    const second = await repo.add('u1', input('porsche-911-996'));
    await repo.add('u2', input(null, 'Fusca'));

    const list = await repo.list('u1');
    expect(list.map((s) => s.id)).toEqual([second.id, first.id]);
    expect(list[0]).toEqual({
      id: second.id,
      userId: 'u1',
      generationId: 'porsche-911-996',
      customName: null,
      photoUri: `file:///doc/sightings/${second.id}.jpg`,
      takenAt: '2026-01-05T12:00:00.000Z',
      source: 'camera',
      lat: null,
      lng: null,
      createdAt: '2026-01-01T10:00:01.000Z',
    });
    expect(storePhoto).toHaveBeenCalledWith('file:///tmp/original.jpg', second.id);
    expect((await repo.list('u2')).map((s) => s.customName)).toEqual(['Fusca']);
  });

  test('usuário sem capturas → []', async () => {
    expect(await new LocalSightingsRepository({ storePhoto }).list('ninguem')).toEqual([]);
  });

  test('ids únicos, createdAt em ISO e dados persistidos para outra instância', async () => {
    const repo = new LocalSightingsRepository({ storePhoto });
    const a = await repo.add('u1', input('porsche-911-993'));
    const b = await repo.add('u1', input('porsche-911-993'));
    expect(a.id).not.toBe(b.id);
    expect(a.createdAt).toMatch(ISO);

    const again = await new LocalSightingsRepository({ storePhoto }).list('u1');
    expect(again).toHaveLength(2);
  });
});

describe('storePhotoLocally', () => {
  beforeEach(() => {
    // O mock em memória não é exportado pelo pacote; o jest-expo o carrega pelo caminho absoluto.
    const mockPath = path.join(path.dirname(require.resolve('expo-file-system/package.json')), 'mocks', 'FileSystem');
    jest.requireActual<{ __resetMockFileSystem: () => void }>(mockPath).__resetMockFileSystem();
    jest.mocked(preparePhoto).mockReset();
  });

  test('prepara a foto e move para documentDirectory/sightings/<id>.jpg', async () => {
    const prepared = new File(Paths.cache, 'preparada.jpg');
    prepared.create();
    jest.mocked(preparePhoto).mockResolvedValue({ uri: prepared.uri, width: 1600, height: 1200 });

    const uri = await storePhotoLocally('file:///tmp/original.jpg', 'abc-123');

    expect(preparePhoto).toHaveBeenCalledWith('file:///tmp/original.jpg');
    expect(uri).toBe(new File(Paths.document, 'sightings', 'abc-123.jpg').uri);
    expect(new File(uri).exists).toBe(true);
    expect(prepared.exists).toBe(false);
    expect(new Directory(Paths.document, 'sightings').exists).toBe(true);
  });

  test('funciona quando a pasta sightings já existe', async () => {
    new Directory(Paths.document, 'sightings').create();
    const prepared = new File(Paths.cache, 'p2.jpg');
    prepared.create();
    jest.mocked(preparePhoto).mockResolvedValue({ uri: prepared.uri, width: 800, height: 600 });

    const uri = await storePhotoLocally('file:///tmp/o2.jpg', 'id-2');
    expect(new File(uri).exists).toBe(true);
  });
});
