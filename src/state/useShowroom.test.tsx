import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { catalogWithFormerIds, testCatalog } from '../catalog/fixture';
import type { AuthService } from '../data/AuthService';
import { noProfilePhoto } from '../data/ProfilePhotoStore';
import { ServicesProvider, type Services } from '../data/services';
import type { ShowroomStore } from '../data/ShowroomStore';
import type { SightingsRepository } from '../data/SightingsRepository';
import type { User } from '../domain/types';
import { emptyShowroom, placeCard } from '../showroom/showroom';
import { AuthProvider } from './AuthContext';
import { SHOWROOM_LOAD_FAILED, SHOWROOM_SAVE_FAILED, useShowroom } from './useShowroom';

const user: User = { id: 'u1', email: 'gabriel@example.com' };
const sightings: SightingsRepository = { list: jest.fn(async () => []), add: jest.fn(), remove: jest.fn(async () => undefined) };

function makeWrapper(showroom: ShowroomStore, who: User | null = user, catalog = testCatalog) {
  const auth: AuthService = {
    getCurrentUser: jest.fn(async () => who),
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    updateName: jest.fn(),
  };
  const services: Services = { auth, sightings, catalog, storage: 'local', profilePhoto: noProfilePhoto, showroom };
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <AuthProvider>{children}</AuthProvider>
    </ServicesProvider>
  );
}

const saved = placeCard(emptyShowroom(), 2, 'porsche-911-993');

describe('useShowroom', () => {
  test('card de uma versão que foi juntada em outra continua no espaço, com o ID da versão que ficou', async () => {
    const merged = catalogWithFormerIds('porsche-911-993', ['porsche-911-993-carrera-s']);
    const store: ShowroomStore = { get: jest.fn(async () => placeCard(emptyShowroom(), 2, 'porsche-911-993-carrera-s')), set: jest.fn() };
    const { result } = await renderHook(() => useShowroom(), { wrapper: makeWrapper(store, user, merged) });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.slots).toEqual(saved);
  });

  test('lê a showroom guardada do usuário logado', async () => {
    const store: ShowroomStore = { get: jest.fn(async () => saved), set: jest.fn() };
    const { result } = await renderHook(() => useShowroom(), { wrapper: makeWrapper(store) });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(store.get).toHaveBeenCalledWith('u1');
    expect(result.current.slots).toEqual(saved);
    expect(result.current.error).toBeNull();
  });

  test('save mostra a mudança na hora e guarda para o usuário', async () => {
    const store: ShowroomStore = { get: jest.fn(async () => emptyShowroom()), set: jest.fn(async () => undefined) };
    const { result } = await renderHook(() => useShowroom(), { wrapper: makeWrapper(store) });
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(() => result.current.save(saved));
    expect(store.set).toHaveBeenCalledWith('u1', saved);
    expect(result.current.slots).toEqual(saved);
    expect(result.current.saving).toBe(false);
  });

  test('se guardar falha, a showroom volta ao que era e aparece o aviso', async () => {
    const store: ShowroomStore = {
      get: jest.fn(async () => emptyShowroom()),
      set: jest.fn(async () => {
        throw new Error('Supabase: guardar a showroom: offline');
      }),
    };
    const { result } = await renderHook(() => useShowroom(), { wrapper: makeWrapper(store) });
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(() => result.current.save(saved));
    expect(result.current.slots).toEqual(emptyShowroom());
    expect(result.current.error).toBe(SHOWROOM_SAVE_FAILED);
  });

  test('se a leitura falha, nada é guardado por cima (apagaria a showroom de verdade) até ler de novo', async () => {
    let fail = true;
    const store: ShowroomStore = {
      get: jest.fn(async () => {
        if (fail) throw new Error('offline');
        return saved;
      }),
      set: jest.fn(async () => undefined),
    };
    const { result } = await renderHook(() => useShowroom(), { wrapper: makeWrapper(store) });
    await waitFor(() => expect(result.current.error).toBe(SHOWROOM_LOAD_FAILED));
    expect(result.current.ready).toBe(false);
    await act(() => result.current.save(placeCard(emptyShowroom(), 0, 'ferrari-f40-f40')));
    expect(store.set).not.toHaveBeenCalled();

    fail = false;
    await act(async () => result.current.reload());
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.slots).toEqual(saved);
    expect(result.current.error).toBeNull();
  });

  test('sem ninguém logado, não lê nem guarda', async () => {
    const store: ShowroomStore = { get: jest.fn(async () => saved), set: jest.fn() };
    const { result } = await renderHook(() => useShowroom(), { wrapper: makeWrapper(store, null) });
    await act(() => result.current.save(saved));
    expect(store.get).not.toHaveBeenCalled();
    expect(store.set).not.toHaveBeenCalled();
    expect(result.current.ready).toBe(false);
    expect(result.current.slots).toEqual(emptyShowroom());
  });
});
