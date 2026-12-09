import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { withCurrentGenerationIds } from '../catalog/catalog';
import { useServices } from '../data/services';
import type { NewSighting, Sighting } from '../domain/types';
import { useAuth } from './AuthContext';

export interface SightingsContextValue {
  /** Capturas do usuário logado, da mais recente para a mais antiga */
  sightings: Sighting[];
  loading: boolean;
  /** true quando a última carga falhou (sem rede, por exemplo). */
  error: boolean;
  add(input: NewSighting): Promise<Sighting>;
  /** Apaga a captura e a foto dela. Se falhar, a captura continua na lista e o erro sobe. */
  remove(id: string): Promise<void>;
  /** Lê de novo. Se falhar, liga `error` e mantém o que já estava na tela. */
  reload(): Promise<void>;
}

const SightingsContext = createContext<SightingsContextValue | null>(null);

export function SightingsProvider({ children }: { children: ReactNode }): ReactElement {
  const { sightings: repository, catalog } = useServices();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    setError(false);
    if (userId === null) {
      setSightings([]);
      return;
    }
    setLoading(true);
    try {
      setSightings(withCurrentGenerationIds(catalog, await repository.list(userId)));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [repository, catalog, userId]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true);
    setError(false);
    (userId === null ? Promise.resolve([] as Sighting[]) : repository.list(userId))
      .then((list) => {
        if (active) setSightings(withCurrentGenerationIds(catalog, list));
      })
      .catch(() => {
        // Usuário novo na tela: as capturas de quem estava antes não podem ficar.
        if (active) {
          setSightings([]);
          setError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository, catalog, userId, authLoading]);

  const add = useCallback(
    async (input: NewSighting) => {
      if (userId === null) throw new Error('Faça login para registrar uma captura.');
      const created = await repository.add(userId, input);
      setSightings((current) => [created, ...current]);
      return created;
    },
    [repository, userId],
  );

  const remove = useCallback(
    async (id: string) => {
      if (userId === null) throw new Error('Faça login para apagar uma captura.');
      await repository.remove(userId, id);
      setSightings((current) => current.filter((s) => s.id !== id));
    },
    [repository, userId],
  );

  const value = useMemo(
    () => ({ sightings, loading, error, add, remove, reload }),
    [sightings, loading, error, add, remove, reload],
  );
  return <SightingsContext.Provider value={value}>{children}</SightingsContext.Provider>;
}

export function useSightings(): SightingsContextValue {
  const value = useContext(SightingsContext);
  if (!value) throw new Error('useSightings precisa ser usado dentro de um SightingsProvider.');
  return value;
}
