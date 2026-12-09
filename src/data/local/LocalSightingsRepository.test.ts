import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import path from 'path';
import type { NewSighting } from '../../domain/types';
import { preparePhoto } from '../photo';
import { LocalSightingsRepository, resolvePhotoUri, storePhotoLocally } from './LocalSightingsRepository';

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
  // storePhoto devolve o caminho relativo à pasta de documentos; o repositório resolve na leitura.
  const storePhoto = jest.fn(async (_source: string, id: string) => `sightings/${id}.jpg`);
  const documentUri = () => 'file:///doc/';

  beforeEach(() => storePhoto.mockClear());

  test('add + list: mais recente primeiro, isolado por usuário', async () => {
    const repo = new LocalSightingsRepository({ storePhoto, documentUri, now: ticking() });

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

  test('remove tira a captura e apaga a foto dela; as outras ficam', async () => {
    const deletePhoto = jest.fn();
    const repo = new LocalSightingsRepository({ storePhoto, documentUri, now: ticking(), deletePhoto });
    const first = await repo.add('u1', input('porsche-911-993'));
    const second = await repo.add('u1', input('porsche-911-996'));
    await repo.remove('u1', first.id);
    expect((await repo.list('u1')).map((s) => s.id)).toEqual([second.id]);
    expect(deletePhoto).toHaveBeenCalledWith(`file:///doc/sightings/${first.id}.jpg`);
  });

  test('remove de captura que não existe não muda nada nem apaga foto', async () => {
    const deletePhoto = jest.fn();
    const repo = new LocalSightingsRepository({ storePhoto, documentUri, now: ticking(), deletePhoto });
    const kept = await repo.add('u1', input('porsche-911-993'));
    await repo.remove('u1', 'nao-existe');
    expect((await repo.list('u1')).map((s) => s.id)).toEqual([kept.id]);
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  test('foto que não dá para apagar não impede apagar a captura', async () => {
    const deletePhoto = jest.fn(() => {
      throw new Error('arquivo sumiu');
    });
    const repo = new LocalSightingsRepository({ storePhoto, documentUri, now: ticking(), deletePhoto });
    const gone = await repo.add('u1', input('porsche-911-993'));
    await repo.remove('u1', gone.id);
    expect(await repo.list('u1')).toEqual([]);
  });

  test('usuário sem capturas → []', async () => {
    expect(await new LocalSightingsRepository({ storePhoto, documentUri }).list('ninguem')).toEqual([]);
  });

  test('ids únicos, createdAt em ISO e dados persistidos para outra instância', async () => {
    const repo = new LocalSightingsRepository({ storePhoto, documentUri });
    const a = await repo.add('u1', input('porsche-911-993'));
    const b = await repo.add('u1', input('porsche-911-993'));
    expect(a.id).not.toBe(b.id);
    expect(a.createdAt).toMatch(ISO);

    const again = await new LocalSightingsRepository({ storePhoto, documentUri }).list('u1');
    expect(again).toHaveLength(2);
  });

  test('guarda o caminho relativo: se a pasta do app mudar (atualização do Expo Go), a foto continua achada', async () => {
    const before = new LocalSightingsRepository({ storePhoto, documentUri: () => 'file:///old-container/Documents/' });
    const added = await before.add('u1', input('porsche-911-993'));
    expect(added.photoUri).toBe(`file:///old-container/Documents/sightings/${added.id}.jpg`);

    const raw = JSON.parse((await AsyncStorage.getItem('cardex.sightings.u1')) ?? '[]') as { photoUri: string }[];
    expect(raw[0]?.photoUri).toBe(`sightings/${added.id}.jpg`);

    const after = new LocalSightingsRepository({ storePhoto, documentUri: () => 'file:///new-container/Documents/' });
    expect((await after.list('u1'))[0]?.photoUri).toBe(`file:///new-container/Documents/sightings/${added.id}.jpg`);
  });

  test('registro antigo com caminho absoluto é reapontado para a pasta atual, e continua assim depois de outro add', async () => {
    const legacy = {
      id: 'old-1',
      userId: 'u1',
      generationId: 'porsche-911-993',
      customName: null,
      photoUri: 'file:///var/mobile/Containers/Data/Application/OLD/Documents/ExponentExperienceData/cardex/sightings/old-1.jpg',
      takenAt: '2026-01-02T12:00:00.000Z',
      source: 'camera',
      lat: null,
      lng: null,
      createdAt: '2026-01-02T12:00:00.000Z',
    };
    await AsyncStorage.setItem('cardex.sightings.u1', JSON.stringify([legacy]));
    const repo = new LocalSightingsRepository({ storePhoto, documentUri: () => 'file:///new/', now: () => new Date('2026-02-01T00:00:00.000Z') });

    expect((await repo.list('u1'))[0]?.photoUri).toBe('file:///new/sightings/old-1.jpg');
    await repo.add('u1', input('porsche-911-996'));
    const later = new LocalSightingsRepository({ storePhoto, documentUri: () => 'file:///newer/' });
    expect((await later.list('u1')).map((s) => s.photoUri)).toEqual([
      expect.stringMatching(/^file:\/\/\/newer\/sightings\/.+\.jpg$/),
      'file:///newer/sightings/old-1.jpg',
    ]);
  });
});

describe('resolvePhotoUri', () => {
  test('caminho relativo → dentro da pasta de documentos', () => {
    expect(resolvePhotoUri('sightings/a.jpg', 'file:///doc/')).toBe('file:///doc/sightings/a.jpg');
    expect(resolvePhotoUri('sightings/a.jpg', 'file:///doc')).toBe('file:///doc/sightings/a.jpg');
  });

  test('URI absoluta fora de sightings, ou de outro esquema, fica como está', () => {
    expect(resolvePhotoUri('file:///tmp/x.jpg', 'file:///doc/')).toBe('file:///tmp/x.jpg');
    expect(resolvePhotoUri('https://example.com/sightings/a.jpg', 'file:///doc/')).toBe('https://example.com/sightings/a.jpg');
  });
});

describe('storePhotoLocally', () => {
  beforeEach(() => {
    // O mock em memória não é exportado pelo pacote; o jest-expo o carrega pelo caminho absoluto.
    const mockPath = path.join(path.dirname(require.resolve('expo-file-system/package.json')), 'mocks', 'FileSystem');
    jest.requireActual<{ __resetMockFileSystem: () => void }>(mockPath).__resetMockFileSystem();
    jest.mocked(preparePhoto).mockReset();
  });

  test('prepara a foto, move para documentDirectory/sightings/<id>.jpg e devolve o caminho relativo', async () => {
    const prepared = new File(Paths.cache, 'preparada.jpg');
    prepared.create();
    jest.mocked(preparePhoto).mockResolvedValue({ uri: prepared.uri, width: 1600, height: 1200 });

    const stored = await storePhotoLocally('file:///tmp/original.jpg', 'abc-123');

    expect(preparePhoto).toHaveBeenCalledWith('file:///tmp/original.jpg');
    expect(stored).toBe('sightings/abc-123.jpg');
    expect(new File(Paths.document, 'sightings', 'abc-123.jpg').exists).toBe(true);
    expect(prepared.exists).toBe(false);
    expect(new Directory(Paths.document, 'sightings').exists).toBe(true);
  });

  test('funciona quando a pasta sightings já existe', async () => {
    new Directory(Paths.document, 'sightings').create();
    const prepared = new File(Paths.cache, 'p2.jpg');
    prepared.create();
    jest.mocked(preparePhoto).mockResolvedValue({ uri: prepared.uri, width: 800, height: 600 });

    await storePhotoLocally('file:///tmp/o2.jpg', 'id-2');
    expect(new File(Paths.document, 'sightings', 'id-2.jpg').exists).toBe(true);
  });
});
