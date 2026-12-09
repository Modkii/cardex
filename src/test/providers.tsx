import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { testCatalog } from '../catalog/fixture';
import type { AuthService } from '../data/AuthService';
import { noProfilePhoto, type ProfilePhotoStore } from '../data/ProfilePhotoStore';
import { ServicesProvider, type Services } from '../data/services';
import { noShowroom, type ShowroomStore } from '../data/ShowroomStore';
import type { SightingsRepository } from '../data/SightingsRepository';
import type { Sighting, User } from '../domain/types';
import { AuthProvider } from '../state/AuthContext';
import { SightingsProvider } from '../state/SightingsContext';

export const testUser: User = { id: 'u1', email: 'gabriel@example.com' };

let counter = 0;

/** Captura de teste; `n` desloca a data para ordenar várias. */
export function makeSighting(overrides: Partial<Sighting> = {}): Sighting {
  counter += 1;
  const n = counter;
  return {
    id: `s${n}`,
    userId: testUser.id,
    generationId: 'porsche-911-993',
    customName: null,
    photoUri: `file:///doc/sightings/s${n}.jpg`,
    takenAt: `2026-01-${String(n).padStart(2, '0')}T12:00:00.000Z`,
    source: 'camera',
    lat: null,
    lng: null,
    createdAt: `2026-01-${String(n).padStart(2, '0')}T12:00:01.000Z`,
    ...overrides,
  };
}

export interface ProvidersOptions {
  sightings?: Sighting[];
  user?: User | null;
  auth?: Partial<AuthService>;
  /** Troca métodos do repositório (ex.: `list` que falha ou que nunca responde). */
  repository?: Partial<SightingsRepository>;
  storage?: Services['storage'];
  /** Troca métodos da foto de perfil. Sem isso, o usuário não tem foto. */
  profilePhoto?: Partial<ProfilePhotoStore>;
  /** Troca métodos da showroom. Sem isso, ela começa vazia e não guarda nada. */
  showroom?: Partial<ShowroomStore>;
}

/** Renderiza uma tela com ServicesProvider (catálogo de teste) → AuthProvider → SightingsProvider. */
export async function renderWithProviders(
  ui: ReactElement,
  {
    sightings = [],
    user = testUser,
    auth = {},
    repository: repositoryOverrides = {},
    storage = 'local',
    profilePhoto = {},
    showroom = {},
  }: ProvidersOptions = {},
) {
  const authService: AuthService = {
    getCurrentUser: jest.fn(async () => user),
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(async () => undefined),
    updateName: jest.fn(async (name: string) => ({ ...(user ?? testUser), name })),
    ...auth,
  };
  const repository: SightingsRepository = { list: jest.fn(async () => sightings), add: jest.fn(), remove: jest.fn(async () => undefined), ...repositoryOverrides };
  const services: Services = {
    auth: authService,
    sightings: repository,
    profilePhoto: { ...noProfilePhoto, ...profilePhoto },
    showroom: { ...noShowroom, ...showroom },
    catalog: testCatalog,
    storage,
  };
  const result = await render(
    <ServicesProvider services={services}>
      <AuthProvider>
        <SightingsProvider>{ui}</SightingsProvider>
      </AuthProvider>
    </ServicesProvider>,
  );
  return { ...result, services, screen };
}
