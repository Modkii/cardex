import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';
import { getCatalog } from '../catalog/catalog';
import type { Catalog } from '../domain/types';
import type { AuthService } from './AuthService';
import { LocalAuthService } from './local/LocalAuthService';
import { LocalProfilePhotoStore } from './local/LocalProfilePhotoStore';
import { LocalShowroomStore } from './local/LocalShowroomStore';
import { LocalSightingsRepository } from './local/LocalSightingsRepository';
import type { ProfilePhotoStore } from './ProfilePhotoStore';
import type { ShowroomStore } from './ShowroomStore';
import type { SightingsRepository } from './SightingsRepository';
import { createSupabaseClient } from './supabase/client';
import { getSupabaseConfig, type SupabaseConfig } from './supabase/config';
import { createProfilePhotoGateway } from './supabase/profilePhotoGateway';
import { createShowroomGateway } from './supabase/showroomGateway';
import { createSightingsGateway } from './supabase/sightingsGateway';
import { SupabaseAuthService } from './supabase/SupabaseAuthService';
import { SupabaseProfilePhotoStore } from './supabase/SupabaseProfilePhotoStore';
import { SupabaseShowroomStore } from './supabase/SupabaseShowroomStore';
import { SupabaseSightingsRepository } from './supabase/SupabaseSightingsRepository';

export interface Services {
  auth: AuthService;
  sightings: SightingsRepository;
  profilePhoto: ProfilePhotoStore;
  showroom: ShowroomStore;
  catalog: Catalog;
  /** Onde o login e as capturas ficam: no Supabase ou só neste aparelho. */
  storage: 'cloud' | 'local';
}

/**
 * Com o `.env` do Supabase, login e capturas vão para a nuvem; sem ele, ficam no aparelho
 * (implementações da Fase 1). As telas não sabem a diferença.
 */
export function createServices(config: SupabaseConfig | null = getSupabaseConfig()): Services {
  const catalog = getCatalog();
  if (config === null) {
    return {
      auth: new LocalAuthService(),
      sightings: new LocalSightingsRepository(),
      profilePhoto: new LocalProfilePhotoStore(),
      showroom: new LocalShowroomStore(),
      catalog,
      storage: 'local',
    };
  }
  const client = createSupabaseClient(config);
  return {
    auth: new SupabaseAuthService(client.auth),
    sightings: new SupabaseSightingsRepository(createSightingsGateway(client)),
    profilePhoto: new SupabaseProfilePhotoStore(createProfilePhotoGateway(client)),
    showroom: new SupabaseShowroomStore(createShowroomGateway(client)),
    catalog,
    storage: 'cloud',
  };
}

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({
  services,
  children,
}: {
  services?: Services;
  children: ReactNode;
}): ReactElement {
  const value = useMemo(() => services ?? createServices(), [services]);
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices precisa ser usado dentro de um ServicesProvider.');
  return services;
}
