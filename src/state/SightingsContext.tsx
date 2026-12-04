import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { useServices } from '../data/services';
import type { NewSighting, Sighting } from '../domain/types';
import { useAuth } from './AuthContext';

export interface SightingsContextValue {
  /** Capturas do usuário logado, da mais recente para a mais antiga */
  sightings: Sighting[];
  loading: boolean;
  add(input: NewSighting): Promise<Sighting>;
  reload(): Promise<void>;
}

const SightingsContext = createContext<SightingsContextValue | null>(null);

export function SightingsProvider({ children }: { children: ReactNode }): ReactElement {
  const { sightings: repository } = useServices();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (userId === null) {
      setSightings([]);
      return;
    }
    setSightings(await repository.list(userId));
  }, [repository, userId]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true);
    (userId === null ? Promise.resolve([] as Sighting[]) : repository.list(userId))
      .then((list) => {
        if (active) setSightings(list);
      })
      .catch(() => {
        if (active) setSightings([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository, userId, authLoading]);

  const add = useCallback(
    async (input: NewSighting) => {
      if (userId === null) throw new Error('Faça login para registrar uma captura.');
      const created = await repository.add(userId, input);
      setSightings((current) => [created, ...current]);
      return created;
    },
    [repository, userId],
  );

  const value = useMemo(() => ({ sightings, loading, add, reload }), [sightings, loading, add, reload]);
  return <SightingsContext.Provider value={value}>{children}</SightingsContext.Provider>;
}

export function useSightings(): SightingsContextValue {
  const value = useContext(SightingsContext);
  if (!value) throw new Error('useSightings precisa ser usado dentro de um SightingsProvider.');
  return value;
}
