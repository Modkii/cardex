import type { NewSighting } from '../../domain/types';
import { DeleteRefusedError } from '../SightingsRepository';
import type { NewSightingRow, SightingRow } from './sightingRow';
import {
  LIST_TIMEOUT_MS,
  SIGNED_URL_TTL_SECONDS,
  SupabaseSightingsRepository,
  type SightingsGateway,
} from './SupabaseSightingsRepository';

const input: NewSighting = {
  generationId: 'porsche-911-993',
  customName: null,
  sourcePhotoUri: 'file:///camera/original.jpg',
  takenAt: '2026-12-06T10:00:00.000Z',
  source: 'camera',
  lat: null,
  lng: null,
};

function makeRow(n: number, userId = 'u1'): SightingRow {
  return {
    id: `s${n}`,
    user_id: userId,
    generation_id: 'porsche-911-993',
    custom_name: null,
    photo_path: `${userId}/s${n}.jpg`,
    taken_at: `2026-12-0${n}T10:00:00+00:00`,
    source: 'gallery',
    lat: null,
    lng: null,
    created_at: `2026-12-0${n}T10:00:01+00:00`,
  };
}

/** Gateway em memória: `rows` já vem na ordem do banco (mais nova primeiro). */
function makeGateway(rows: SightingRow[] = []) {
  const calls: string[] = [];
  const files = new Map<string, ArrayBuffer>();
  const gateway = {
    selectPage: jest.fn<Promise<SightingRow[]>, [string, number, number]>(async (userId, from, to) =>
      rows.filter((r) => r.user_id === userId).slice(from, to + 1),
    ),
    insert: jest.fn<Promise<SightingRow>, [NewSightingRow]>(async (row) => {
      calls.push('insert');
      return { ...row, created_at: '2026-12-06T10:00:05.5+00:00' };
    }),
    findById: jest.fn<Promise<SightingRow | null>, [string]>(async (id) => rows.find((r) => r.id === id) ?? null),
    deleteRow: jest.fn<Promise<boolean>, [string]>(async (id) => {
      calls.push('deleteRow');
      const at = rows.findIndex((r) => r.id === id);
      if (at < 0) return false;
      rows.splice(at, 1);
      return true;
    }),
    upload: jest.fn<Promise<void>, [string, ArrayBuffer]>(async (path, bytes) => {
      calls.push('upload');
      files.set(path, bytes);
    }),
    remove: jest.fn<Promise<void>, [string]>(async (path) => {
      calls.push('remove');
      files.delete(path);
    }),
    signUrls: jest.fn<Promise<Map<string, string>>, [string[], number]>(
      async (paths) => new Map(paths.map((p) => [p, `https://signed.test/${p}?token=t`])),
    ),
  } satisfies SightingsGateway;
  return { gateway, calls, files };
}

const bytes = new Uint8Array([0xff, 0xd8, 0xff]).buffer;

function makeRepository(gateway: SightingsGateway, pageSize?: number) {
  const preparePhoto = jest.fn(async () => ({ uri: 'file:///cache/prepared.jpg' }));
  const readPhoto = jest.fn(async () => bytes);
  const repository = new SupabaseSightingsRepository(gateway, { preparePhoto, readPhoto, newId: () => 'id-1', pageSize });
  return { repository, preparePhoto, readPhoto };
}

describe('SupabaseSightingsRepository.remove', () => {
  test('apaga a linha e depois a foto da pasta do usuário', async () => {
    const rows = [makeRow(1), makeRow(2)];
    const { gateway, calls } = makeGateway(rows);
    const { repository } = makeRepository(gateway);
    await repository.remove('u1', 's1');
    expect(calls).toEqual(['deleteRow', 'remove']);
    expect(gateway.remove).toHaveBeenCalledWith('u1/s1.jpg');
    expect(rows.map((r) => r.id)).toEqual(['s2']);
  });

  test('se o banco não apaga e a captura continua lá (falta a permissão), avisa e a foto fica', async () => {
    const { gateway } = makeGateway([makeRow(1)]);
    gateway.deleteRow.mockResolvedValueOnce(false);
    const { repository } = makeRepository(gateway);
    await expect(repository.remove('u1', 's1')).rejects.toBeInstanceOf(DeleteRefusedError);
    expect(gateway.remove).not.toHaveBeenCalled();
  });

  test('captura que já não existe (apagada em outro aparelho): a foto sai e não dá erro', async () => {
    const { gateway } = makeGateway([]);
    const { repository } = makeRepository(gateway);
    await expect(repository.remove('u1', 's9')).resolves.toBeUndefined();
    expect(gateway.remove).toHaveBeenCalledWith('u1/s9.jpg');
  });

  test('sem rede ao apagar a linha: o erro sobe e a foto fica', async () => {
    const { gateway } = makeGateway([makeRow(1)]);
    gateway.deleteRow.mockRejectedValueOnce(new Error('sem rede'));
    const { repository } = makeRepository(gateway);
    await expect(repository.remove('u1', 's1')).rejects.toThrow('sem rede');
    expect(gateway.remove).not.toHaveBeenCalled();
  });

  test('se apagar a foto falha, a captura continua apagada (sobra só o arquivo)', async () => {
    const { gateway } = makeGateway([makeRow(1)]);
    gateway.remove.mockRejectedValueOnce(new Error('sem rede'));
    const { repository } = makeRepository(gateway);
    await expect(repository.remove('u1', 's1')).resolves.toBeUndefined();
  });
});

describe('SupabaseSightingsRepository.add', () => {
  test('prepara a foto, envia para a pasta do usuário e grava a linha', async () => {
    const { gateway, files } = makeGateway();
    const { repository, preparePhoto, readPhoto } = makeRepository(gateway);

    const created = await repository.add('u1', input);

    expect(preparePhoto).toHaveBeenCalledWith('file:///camera/original.jpg');
    expect(readPhoto).toHaveBeenCalledWith('file:///cache/prepared.jpg');
    expect(files.get('u1/id-1.jpg')).toBe(bytes);
    expect(gateway.insert).toHaveBeenCalledWith({
      id: 'id-1',
      user_id: 'u1',
      generation_id: 'porsche-911-993',
      custom_name: null,
      photo_path: 'u1/id-1.jpg',
      taken_at: '2026-12-06T10:00:00.000Z',
      source: 'camera',
      lat: null,
      lng: null,
    });
    expect(created).toEqual({
      id: 'id-1',
      userId: 'u1',
      generationId: 'porsche-911-993',
      customName: null,
      photoUri: 'file:///cache/prepared.jpg',
      takenAt: '2026-12-06T10:00:00.000Z',
      source: 'camera',
      lat: null,
      lng: null,
      createdAt: '2026-12-06T10:00:05.500Z',
    });
  });

  test('envia a foto antes de gravar a linha', async () => {
    const { gateway, calls } = makeGateway();
    await makeRepository(gateway).repository.add('u1', input);
    expect(calls).toEqual(['upload', 'insert']);
  });

  test('se a linha não grava (o banco confirma que ela não existe), apaga a foto enviada e propaga o erro', async () => {
    const { gateway, files } = makeGateway();
    gateway.insert.mockRejectedValueOnce(new Error('insert falhou'));
    await expect(makeRepository(gateway).repository.add('u1', input)).rejects.toThrow('insert falhou');
    expect(gateway.findById).toHaveBeenCalledWith('id-1');
    expect(gateway.remove).toHaveBeenCalledWith('u1/id-1.jpg');
    expect(files.size).toBe(0);
  });

  test('resposta perdida: a linha gravou mas o insert deu erro; a captura vale e a foto fica', async () => {
    const { gateway, files } = makeGateway();
    gateway.insert.mockRejectedValueOnce(new Error('resposta perdida'));
    gateway.findById.mockResolvedValueOnce({
      id: 'id-1',
      user_id: 'u1',
      generation_id: 'porsche-911-993',
      custom_name: null,
      photo_path: 'u1/id-1.jpg',
      taken_at: '2026-12-06T10:00:00+00:00',
      source: 'camera',
      lat: null,
      lng: null,
      created_at: '2026-12-06T10:00:05+00:00',
    });
    const created = await makeRepository(gateway).repository.add('u1', input);
    expect(created).toMatchObject({ id: 'id-1', photoUri: 'file:///cache/prepared.jpg', createdAt: '2026-12-06T10:00:05.000Z' });
    expect(gateway.remove).not.toHaveBeenCalled();
    expect(files.has('u1/id-1.jpg')).toBe(true);
  });

  test('sem conseguir conferir se a linha gravou, não apaga a foto (pode ser de uma captura salva)', async () => {
    const { gateway, files } = makeGateway();
    gateway.insert.mockRejectedValueOnce(new Error('insert falhou'));
    gateway.findById.mockRejectedValueOnce(new Error('sem rede'));
    await expect(makeRepository(gateway).repository.add('u1', input)).rejects.toThrow('insert falhou');
    expect(gateway.remove).not.toHaveBeenCalled();
    expect(files.has('u1/id-1.jpg')).toBe(true);
  });

  test('se nem a limpeza funciona, o erro continua sendo o da linha', async () => {
    const { gateway } = makeGateway();
    gateway.insert.mockRejectedValueOnce(new Error('insert falhou'));
    gateway.remove.mockRejectedValueOnce(new Error('remove falhou'));
    await expect(makeRepository(gateway).repository.add('u1', input)).rejects.toThrow('insert falhou');
  });

  test('se o envio da foto falha, nenhuma linha é gravada', async () => {
    const { gateway } = makeGateway();
    gateway.upload.mockRejectedValueOnce(new Error('upload falhou'));
    await expect(makeRepository(gateway).repository.add('u1', input)).rejects.toThrow('upload falhou');
    expect(gateway.insert).not.toHaveBeenCalled();
    expect(gateway.remove).not.toHaveBeenCalled();
  });
});

describe('SupabaseSightingsRepository.list', () => {
  test('devolve as capturas na ordem do banco, com a URL assinada de cada foto', async () => {
    const { gateway } = makeGateway([makeRow(3), makeRow(2), makeRow(1), makeRow(9, 'outro')]);
    const list = await makeRepository(gateway).repository.list('u1');
    expect(list.map((s) => s.id)).toEqual(['s3', 's2', 's1']);
    expect(list[0]?.photoUri).toBe('https://signed.test/u1/s3.jpg?token=t');
    expect(list[0]?.createdAt).toBe('2026-12-03T10:00:01.000Z');
    expect(gateway.signUrls).toHaveBeenCalledWith(['u1/s3.jpg', 'u1/s2.jpg', 'u1/s1.jpg'], SIGNED_URL_TTL_SECONDS);
    expect(SIGNED_URL_TTL_SECONDS).toBe(86400);
  });

  test('sem capturas não pede URLs', async () => {
    const { gateway } = makeGateway();
    await expect(makeRepository(gateway).repository.list('u1')).resolves.toEqual([]);
    expect(gateway.signUrls).not.toHaveBeenCalled();
  });

  test('busca todas as páginas quando há mais capturas do que cabe em uma', async () => {
    const { gateway } = makeGateway([makeRow(5), makeRow(4), makeRow(3), makeRow(2), makeRow(1)]);
    const list = await makeRepository(gateway, 2).repository.list('u1');
    expect(list.map((s) => s.id)).toEqual(['s5', 's4', 's3', 's2', 's1']);
    expect(gateway.selectPage.mock.calls).toEqual([
      ['u1', 0, 1],
      ['u1', 2, 3],
      ['u1', 4, 5],
    ]);
  });

  test('número de capturas igual ao tamanho da página termina com uma página vazia', async () => {
    const { gateway } = makeGateway([makeRow(2), makeRow(1)]);
    const list = await makeRepository(gateway, 2).repository.list('u1');
    expect(list).toHaveLength(2);
    expect(gateway.selectPage).toHaveBeenCalledTimes(2);
  });

  test('foto sem URL assinada (arquivo sumiu) fica com photoUri vazia', async () => {
    const { gateway } = makeGateway([makeRow(2), makeRow(1)]);
    gateway.signUrls.mockResolvedValueOnce(new Map([['u1/s2.jpg', 'https://signed.test/u1/s2.jpg?token=t']]));
    const list = await makeRepository(gateway).repository.list('u1');
    expect(list.map((s) => s.photoUri)).toEqual(['https://signed.test/u1/s2.jpg?token=t', '']);
  });

  test('leitura que não responde desiste depois de LIST_TIMEOUT_MS, para a tela poder avisar', async () => {
    const { gateway } = makeGateway();
    gateway.selectPage.mockReturnValueOnce(new Promise<never>(() => undefined));
    jest.useFakeTimers();
    try {
      let outcome = 'pendente';
      void makeRepository(gateway).repository.list('u1').then(
        () => { outcome = 'ok'; },
        (error: Error) => { outcome = error.message; },
      );
      await jest.advanceTimersByTimeAsync(LIST_TIMEOUT_MS - 1);
      expect(outcome).toBe('pendente');
      await jest.advanceTimersByTimeAsync(1);
      expect(outcome).toContain('demorou');
      expect(LIST_TIMEOUT_MS).toBeLessThanOrEqual(15000);
    } finally {
      jest.useRealTimers();
    }
  });

  test('erro ao ler as capturas é propagado', async () => {
    const { gateway } = makeGateway();
    gateway.selectPage.mockRejectedValueOnce(new Error('sem rede'));
    await expect(makeRepository(gateway).repository.list('u1')).rejects.toThrow('sem rede');
  });
});
