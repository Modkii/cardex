import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { getCatalog } from '../catalog/catalog';
import { testCatalog } from '../catalog/fixture';
import type { AuthService } from './AuthService';
import { LocalAuthService } from './local/LocalAuthService';
import { LocalProfilePhotoStore } from './local/LocalProfilePhotoStore';
import { LocalShowroomStore } from './local/LocalShowroomStore';
import { LocalSightingsRepository } from './local/LocalSightingsRepository';
import { createServices, ServicesProvider, useServices, type Services } from './services';
import type { SightingsRepository } from './SightingsRepository';
import { SupabaseAuthService } from './supabase/SupabaseAuthService';
import { SupabaseProfilePhotoStore } from './supabase/SupabaseProfilePhotoStore';
import { SupabaseShowroomStore } from './supabase/SupabaseShowroomStore';
import { SupabaseSightingsRepository } from './supabase/SupabaseSightingsRepository';
import { noProfilePhoto } from './ProfilePhotoStore';
import { noShowroom } from './ShowroomStore';

const fakeAuth: AuthService = {
  getCurrentUser: jest.fn(async () => null),
  signUp: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
  updateName: jest.fn(),
};
const fakeSightings: SightingsRepository = { list: jest.fn(async () => []), add: jest.fn(), remove: jest.fn(async () => undefined) };

test('useServices fora do ServicesProvider lança erro', async () => {
  const silence = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await expect(renderHook(() => useServices())).rejects.toThrow('ServicesProvider');
  silence.mockRestore();
});

test('ServicesProvider entrega os serviços injetados', async () => {
  const services: Services = { auth: fakeAuth, sightings: fakeSightings, catalog: testCatalog, storage: 'local', profilePhoto: noProfilePhoto, showroom: noShowroom };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>{children}</ServicesProvider>
  );
  const { result } = await renderHook(() => useServices(), { wrapper });
  expect(result.current).toBe(services);
});

test('sem services, o provider cria as implementações locais', async () => {
  const wrapper = ({ children }: { children: ReactNode }) => <ServicesProvider>{children}</ServicesProvider>;
  const { result } = await renderHook(() => useServices(), { wrapper });
  expect(result.current.auth).toBeInstanceOf(LocalAuthService);
  expect(result.current.sightings).toBeInstanceOf(LocalSightingsRepository);
});

test('sem configuração do Supabase, createServices usa as implementações locais', () => {
  const services = createServices(null);
  expect(services.auth).toBeInstanceOf(LocalAuthService);
  expect(services.sightings).toBeInstanceOf(LocalSightingsRepository);
  expect(services.profilePhoto).toBeInstanceOf(LocalProfilePhotoStore);
  expect(services.showroom).toBeInstanceOf(LocalShowroomStore);
  expect(services.storage).toBe('local');
});

test('com a configuração do Supabase, createServices usa a nuvem', () => {
  const services = createServices({ url: 'https://abc.supabase.co', publishableKey: 'sb_publishable_x' });
  expect(services.auth).toBeInstanceOf(SupabaseAuthService);
  expect(services.sightings).toBeInstanceOf(SupabaseSightingsRepository);
  expect(services.profilePhoto).toBeInstanceOf(SupabaseProfilePhotoStore);
  expect(services.showroom).toBeInstanceOf(SupabaseShowroomStore);
  expect(services.storage).toBe('cloud');
});

// A lista de marcas cresce a cada importação; quem confere o conteúdo é o teste do catálogo.
test('createServices usa o catálogo empacotado no app', () => {
  const services = createServices(null);
  expect(services.catalog).toBe(getCatalog());
});
