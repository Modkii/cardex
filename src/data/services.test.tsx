import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { testCatalog } from '../catalog/fixture';
import type { AuthService } from './AuthService';
import { LocalAuthService } from './local/LocalAuthService';
import { LocalSightingsRepository } from './local/LocalSightingsRepository';
import { createServices, ServicesProvider, useServices, type Services } from './services';
import type { SightingsRepository } from './SightingsRepository';

const fakeAuth: AuthService = {
  getCurrentUser: jest.fn(async () => null),
  signUp: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
};
const fakeSightings: SightingsRepository = { list: jest.fn(async () => []), add: jest.fn() };

test('useServices fora do ServicesProvider lança erro', async () => {
  const silence = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await expect(renderHook(() => useServices())).rejects.toThrow('ServicesProvider');
  silence.mockRestore();
});

test('ServicesProvider entrega os serviços injetados', async () => {
  const services: Services = { auth: fakeAuth, sightings: fakeSightings, catalog: testCatalog };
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

test('createServices usa o catálogo real da Fase 1', () => {
  const services = createServices();
  expect(services.auth).toBeInstanceOf(LocalAuthService);
  expect(services.sightings).toBeInstanceOf(LocalSightingsRepository);
  expect(services.catalog.brands.map((b) => b.id).sort()).toEqual(['ferrari', 'lamborghini', 'porsche']);
});
