import { useCallback, useEffect, useRef, useState } from 'react';

import { currentGenerationId } from '../catalog/catalog';
import { useServices } from '../data/services';
import { emptyShowroom, type ShowroomSlots } from '../showroom/showroom';
import { useAuth } from './AuthContext';

export const SHOWROOM_LOAD_FAILED = 'Não foi possível carregar a showroom.';
export const SHOWROOM_SAVE_FAILED = 'Não foi possível salvar a showroom. Tente de novo.';

export interface Showroom {
  slots: (string | null)[];
  /**
   * true depois que a showroom guardada foi lida. Antes disso (ou com a leitura falhando) ela
   * não muda: guardar por cima de uma showroom que não foi lida apagaria a de verdade.
   */
  ready: boolean;
  /** true enquanto uma mudança está sendo guardada; outra mudança espera ela terminar. */
  saving: boolean;
  /** Aviso da leitura ou da mudança que falhou por último, ou null. */
  error: string | null;
  /** Mostra os espaços na hora e guarda; se não der para guardar, volta ao que era. */
  save: (next: ShowroomSlots) => Promise<void>;
  /** Lê de novo (depois de uma leitura que falhou). */
  reload: () => void;
}

/** A showroom do usuário logado. */
export function useShowroom(): Showroom {
  const { showroom, catalog } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [slots, setSlots] = useState<(string | null)[]>(emptyShowroom);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Dois toques seguidos não podem disparar duas gravações que terminem fora de ordem.
  const busy = useRef(false);
  const current = useRef(slots);
  current.current = slots;

  useEffect(() => {
    setSlots(emptyShowroom());
    setReady(false);
    setError(null);
    if (userId === null) return;
    let active = true;
    showroom.get(userId).then(
      (found) => {
        if (!active) return;
        // Card de versão juntada em outra continua no espaço, com o ID da versão que ficou.
        setSlots(found.map((id) => (id === null ? null : (currentGenerationId(catalog, id) ?? id))));
        setReady(true);
      },
      () => {
        if (active) setError(SHOWROOM_LOAD_FAILED);
      },
    );
    return () => {
      active = false;
    };
  }, [showroom, catalog, userId, attempt]);

  const save = useCallback(
    async (next: ShowroomSlots) => {
      if (userId === null || !ready || busy.current) return;
      busy.current = true;
      const previous = current.current;
      setSlots([...next]);
      setSaving(true);
      setError(null);
      try {
        await showroom.set(userId, next);
      } catch {
        setSlots(previous);
        setError(SHOWROOM_SAVE_FAILED);
      } finally {
        busy.current = false;
        setSaving(false);
      }
    },
    [showroom, userId, ready],
  );

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { slots, ready, saving, error, save, reload };
}
