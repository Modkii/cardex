/**
 * @jest-environment ./src/test/nodeFetchEnvironment.js
 *
 * Teste contra o projeto Supabase de verdade: login, upload, leitura e isolamento entre dois usuários.
 * Fica pulado no `npm test`. Para rodar: `npm run test:cloud`, com o `.env` do projeto e um
 * `.env.test.local` (fora do git) contendo dois usuários de teste já confirmados:
 *   CARDEX_TEST_USER_A=email:senha
 *   CARDEX_TEST_USER_B=email:senha
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AuthError } from '../AuthService';
import { parseSupabaseConfig } from './config';
import { createSightingsGateway } from './sightingsGateway';
import { photoPathFor } from './sightingRow';
import { SupabaseAuthService } from './SupabaseAuthService';
import { SupabaseSightingsRepository, type SightingsGateway } from './SupabaseSightingsRepository';

function credentials(value: string | undefined): { email: string; password: string } | null {
  const at = value?.indexOf(':') ?? -1;
  if (!value || at < 1) return null;
  return { email: value.slice(0, at), password: value.slice(at + 1) };
}

const config = parseSupabaseConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const userA = credentials(process.env.CARDEX_TEST_USER_A);
const userB = credentials(process.env.CARDEX_TEST_USER_B);
const ready = config !== null && userA !== null && userB !== null;

/** `fetch` do Node, guardado pelo ambiente de teste: o do jest-expo é um stub que não vai à rede. */
const nodeFetch = (globalThis as unknown as { nodeFetch: typeof fetch }).nodeFetch;

/** Menor JPEG válido (1×1 px). */
const JPEG = Uint8Array.from(
  Buffer.from(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
    'base64',
  ),
);

function session(): { client: SupabaseClient; auth: SupabaseAuthService; gateway: SightingsGateway; repository: SupabaseSightingsRepository } {
  if (!config) throw new Error('sem configuração');
  const client = createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: nodeFetch },
  });
  const gateway = createSightingsGateway(client);
  const repository = new SupabaseSightingsRepository(gateway, {
    preparePhoto: async (uri) => ({ uri }),
    readPhoto: async () => JPEG.buffer.slice(JPEG.byteOffset, JPEG.byteOffset + JPEG.byteLength) as ArrayBuffer,
  });
  return { client, auth: new SupabaseAuthService(client.auth), gateway, repository };
}

(ready ? describe : describe.skip)('Supabase de verdade', () => {
  jest.setTimeout(60_000);

  const a = ready ? session() : null;
  const b = ready ? session() : null;
  let idA = '';
  let idB = '';
  let sightingId = '';
  let pathA = '';

  afterAll(async () => {
    if (a && pathA) await a.gateway.remove(pathA).catch(() => undefined);
    await a?.client.auth.signOut({ scope: 'local' });
    await b?.client.auth.signOut({ scope: 'local' });
  });

  test('senha errada vira invalid_credentials', async () => {
    const attempt = session().auth.signIn(userA!.email, 'senha-errada-de-propósito');
    await expect(attempt).rejects.toBeInstanceOf(AuthError);
    await expect(attempt).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  test('os dois usuários entram e getCurrentUser devolve quem entrou', async () => {
    idA = (await a!.auth.signIn(userA!.email, userA!.password)).id;
    idB = (await b!.auth.signIn(userB!.email, userB!.password)).id;
    expect(idA).not.toBe(idB);
    await expect(a!.auth.getCurrentUser()).resolves.toEqual({ id: idA, email: userA!.email });
  });

  test('sem login não dá para ler a tabela', async () => {
    await expect(session().gateway.selectPage(idA, 0, 9)).rejects.toThrow('ler as capturas');
  });

  test('A registra uma captura; a linha e a foto ficam na pasta de A', async () => {
    const created = await a!.repository.add(idA, {
      generationId: 'porsche-911-993',
      customName: null,
      sourcePhotoUri: 'file:///teste.jpg',
      takenAt: '2026-12-06T10:00:00.000Z',
      source: 'camera',
      lat: null,
      lng: null,
    });
    sightingId = created.id;
    pathA = photoPathFor(idA, sightingId);
    expect(created.userId).toBe(idA);
    expect(created.takenAt).toBe('2026-12-06T10:00:00.000Z');
    expect(Number.isNaN(Date.parse(created.createdAt))).toBe(false);
  });

  test('A lê a captura e baixa a foto pela URL assinada', async () => {
    const list = await a!.repository.list(idA);
    const mine = list.find((s) => s.id === sightingId);
    expect(mine).toMatchObject({ generationId: 'porsche-911-993', customName: null, source: 'camera' });
    expect(list[0]?.id).toBe(sightingId);
    const response = await nodeFetch(mine!.photoUri);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect((await response.arrayBuffer()).byteLength).toBe(JPEG.byteLength);
  });

  test('findById acha a captura de A; id que não existe e captura de outro usuário voltam null', async () => {
    await expect(a!.gateway.findById(sightingId)).resolves.toMatchObject({ id: sightingId, user_id: idA, photo_path: pathA });
    await expect(a!.gateway.findById('00000000-0000-4000-8000-000000000000')).resolves.toBeNull();
    await expect(b!.gateway.findById(sightingId)).resolves.toBeNull();
  });

  test('B não vê a captura de A, nem pedindo pelo id de A', async () => {
    await expect(b!.repository.list(idB)).resolves.toEqual([]);
    await expect(b!.gateway.selectPage(idA, 0, 9)).resolves.toEqual([]);
  });

  test('B não consegue URL para a foto de A', async () => {
    const urls = await b!.gateway.signUrls([pathA], 60).catch(() => new Map<string, string>());
    expect(urls.has(pathA)).toBe(false);
  });

  test('B não grava linha nem foto em nome de A', async () => {
    const intruder = '00000000-0000-4000-8000-00000000beef';
    await expect(
      b!.gateway.insert({
        id: intruder,
        user_id: idA,
        generation_id: 'x',
        custom_name: null,
        photo_path: photoPathFor(idA, intruder),
        taken_at: '2026-12-06T10:00:00.000Z',
        source: 'camera',
        lat: null,
        lng: null,
      }),
    ).rejects.toThrow('gravar a captura');
    await expect(b!.gateway.upload(photoPathFor(idA, intruder), JPEG.buffer as ArrayBuffer)).rejects.toThrow('enviar a foto');
  });

  test('B não apaga a foto de A', async () => {
    await b!.gateway.remove(pathA).catch(() => undefined);
    const urls = await a!.gateway.signUrls([pathA], 60);
    expect(urls.has(pathA)).toBe(true);
  });

  test('foto que não é JPEG é recusada pelo bucket', async () => {
    const path = photoPathFor(idA, '00000000-0000-4000-8000-00000000cafe');
    const upload = a!.client.storage.from('sightings').upload(path, JPEG, { contentType: 'image/png' });
    expect((await upload).error).not.toBeNull();
  });

  test('A apaga a própria foto (limpeza do teste)', async () => {
    await a!.gateway.remove(pathA);
    const urls = await a!.gateway.signUrls([pathA], 60).catch(() => new Map<string, string>());
    expect(urls.has(pathA)).toBe(false);
    pathA = '';
  });
});
