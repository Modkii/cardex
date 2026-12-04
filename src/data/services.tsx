import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';
import { getCatalog } from '../catalog/catalog';
import type { Catalog } from '../domain/types';
import type { AuthService } from './AuthService';
import { LocalAuthService } from './local/LocalAuthService';
import { LocalSightingsRepository } from './local/LocalSightingsRepository';
import type { SightingsRepository } from './SightingsRepository';

export interface Services {
  auth: AuthService;
  sightings: SightingsRepository;
  catalog: Catalog;
}

/** Fase 1: implementações locais. A Fase 2 troca aqui pelas do Supabase, sem mexer nas telas. */
export function createServices(): Services {
  return {
    auth: new LocalAuthService(),
    sightings: new LocalSightingsRepository(),
    catalog: getCatalog(),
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
