import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { catalogWithFormerIds, testCatalog } from '../catalog/fixture';
import type { AuthService } from '../data/AuthService';
import { ServicesProvider, type Services } from '../data/services';
import type { SightingsRepository } from '../data/SightingsRepository';
import type { NewSighting, Sighting } from '../domain/types';
import { AuthProvider } from './AuthContext';
import { SightingsProvider, useSightings } from './SightingsContext';
import { noProfilePhoto } from '../data/ProfilePhotoStore';
import { noShowroom } from '../data/ShowroomStore';

const user = { id: 'u1', email: 'gabriel@example.com' };
const saved: Sighting = {
  id: 's1',
  userId: 'u1',
  generationId: 'porsche-911-993',
  customName: null,
  photoUri: 'file:///doc/sightings/s1.jpg',
  takenAt: '2026-01-05T12:00:00.000Z',
  source: 'camera',
  lat: null,
  lng: null,
  createdAt: '2026-01-05T12:00:01.000Z',
};
const input: NewSighting = {
  generationId: 'ferrari-f40-f40',
  customName: null,
  sourcePhotoUri: 'file:///tmp/f40.jpg',
  takenAt: '2026-02-01T10:00:00.000Z',
  source: 'gallery',
  lat: null,
  lng: null,
};

function makeWrapper(currentUser: typeof user | null, sightings: SightingsRepository, catalog = testCatalog) {
  const auth: AuthService = {
    getCurrentUser: jest.fn(async () => currentUser),
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    updateName: jest.fn(),
  };
  const services: Services = { auth, sightings, catalog, storage: 'local', profilePhoto: noProfilePhoto, showroom: noShowroom };
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <AuthProvider>
        <SightingsProvider>{children}</SightingsProvider>
      </AuthProvider>
    </ServicesProvider>
  );
}

describe('SightingsProvider', () => {
  test('captura de uma versão que foi juntada em outra passa a ser da versão que ficou', async () => {
    const merged = catalogWithFormerIds('porsche-911-993', ['porsche-911-993-carrera-s']);
    const old = { ...saved, generationId: 'porsche-911-993-carrera-s' };
    const outside = { ...saved, id: 's9', generationId: null, customName: 'Fusca' };
    const repo: SightingsRepository = { list: jest.fn(async () => [old, outside]), add: jest.fn(), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo, merged) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.sightings).toEqual([{ ...old, generationId: 'porsche-911-993' }, outside]);
  });

  test('carrega as capturas do usuário logado', async () => {
    const repo: SightingsRepository = { list: jest.fn(async () => [saved]), add: jest.fn(), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(repo.list).toHaveBeenCalledWith('u1');
    expect(result.current.sightings).toEqual([saved]);
  });

  test('add grava no repositório com o id do usuário e coloca a captura no topo', async () => {
    const created: Sighting = { ...saved, id: 's2', generationId: 'ferrari-f40-f40', source: 'gallery' };
    const repo: SightingsRepository = { list: jest.fn(async () => [saved]), add: jest.fn(async () => created), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    let returned: Sighting | undefined;
    await act(async () => {
      returned = await result.current.add(input);
    });
    expect(repo.add).toHaveBeenCalledWith('u1', input);
    expect(returned).toEqual(created);
    expect(result.current.sightings.map((s) => s.id)).toEqual(['s2', 's1']);
  });

  test('remove apaga no repositório com o id do usuário e tira a captura da lista', async () => {
    const remove = jest.fn(async () => undefined);
    const repo: SightingsRepository = { list: jest.fn(async () => [saved]), add: jest.fn(), remove };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.remove(saved.id);
    });
    expect(remove).toHaveBeenCalledWith('u1', saved.id);
    expect(result.current.sightings).toEqual([]);
  });

  test('remove que falha deixa a captura na lista e repassa o erro', async () => {
    const remove = jest.fn(async () => {
      throw new Error('sem rede');
    });
    const repo: SightingsRepository = { list: jest.fn(async () => [saved]), add: jest.fn(), remove };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await expect(result.current.remove(saved.id)).rejects.toThrow('sem rede');
    });
    expect(result.current.sightings).toEqual([saved]);
  });

  test('reload lê o repositório de novo', async () => {
    const list = jest.fn(async () => [saved]);
    const repo: SightingsRepository = { list, add: jest.fn(), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    list.mockResolvedValueOnce([]);
    await act(() => result.current.reload());
    expect(result.current.sightings).toEqual([]);
  });

  test('falha ao carregar liga error, desliga loading e deixa a lista vazia', async () => {
    const repo: SightingsRepository = { list: jest.fn(async () => { throw new Error('sem rede'); }), add: jest.fn(), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(true);
    expect(result.current.sightings).toEqual([]);
  });

  test('reload depois de uma falha limpa o erro e traz as capturas', async () => {
    const list = jest.fn(async (): Promise<Sighting[]> => { throw new Error('sem rede'); });
    const repo: SightingsRepository = { list, add: jest.fn(), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.error).toBe(true));
    list.mockResolvedValueOnce([saved]);
    await act(() => result.current.reload());
    expect(result.current.error).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.sightings).toEqual([saved]);
  });

  test('reload que falha avisa o erro sem apagar as capturas que já estavam na tela', async () => {
    const list = jest.fn(async (): Promise<Sighting[]> => [saved]);
    const repo: SightingsRepository = { list, add: jest.fn(), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(user, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(false);
    list.mockRejectedValueOnce(new Error('sem rede'));
    await act(() => result.current.reload());
    expect(result.current.error).toBe(true);
    expect(result.current.sightings).toEqual([saved]);
  });

  test('sem usuário a lista é vazia e add recusa', async () => {
    const repo: SightingsRepository = { list: jest.fn(async () => [saved]), add: jest.fn(), remove: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useSightings(), { wrapper: makeWrapper(null, repo) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(repo.list).not.toHaveBeenCalled();
    expect(result.current.sightings).toEqual([]);
    await expect(result.current.add(input)).rejects.toThrow('login');
  });

  test('useSightings fora do SightingsProvider lança erro', async () => {
    const silence = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useSightings())).rejects.toThrow('SightingsProvider');
    silence.mockRestore();
  });
});
