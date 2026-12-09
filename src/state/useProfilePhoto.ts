import { useEffect, useRef, useState } from 'react';

import { useServices } from '../data/services';
import { useAuth } from './AuthContext';

export const PHOTO_SAVE_FAILED = 'Não foi possível salvar a foto de perfil. Tente de novo.';
export const PHOTO_REMOVE_FAILED = 'Não foi possível remover a foto de perfil. Tente de novo.';
export const PHOTO_LOAD_FAILED = 'Não foi possível carregar a foto de perfil.';

export interface ProfilePhoto {
  /** URI para exibir a foto, ou null (avatar padrão). */
  uri: string | null;
  /** true enquanto a foto está sendo guardada ou apagada. */
  busy: boolean;
  /** Aviso da leitura, troca ou remoção que falhou por último, ou null. */
  error: string | null;
  save: (sourceUri: string) => Promise<void>;
  remove: () => Promise<void>;
}

/** Foto de perfil do usuário logado. Uma falha nunca derruba o perfil: fica o que já estava na tela, com um aviso. */
export function useProfilePhoto(): ProfilePhoto {
  const { profilePhoto } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Cada troca conta uma mudança: a leitura inicial que chegar depois dela não pode desfazê-la.
  const changes = useRef(0);

  useEffect(() => {
    setUri(null);
    setError(null);
    if (userId === null) return;
    const startedAt = changes.current;
    let active = true;
    profilePhoto.get(userId).then(
      (found) => {
        if (active && changes.current === startedAt) setUri(found);
      },
      // Sem conseguir ler, o perfil abre com o avatar padrão, mas avisa: calado, parecia que a foto tinha sumido.
      () => {
        if (active && changes.current === startedAt) setError(PHOTO_LOAD_FAILED);
      },
    );
    return () => {
      active = false;
    };
  }, [profilePhoto, userId]);

  async function change(action: (id: string) => Promise<string | null>, failure: string) {
    if (userId === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await action(userId);
      changes.current += 1;
      setUri(next);
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return {
    uri,
    busy,
    error,
    save: (sourceUri) => change((id) => profilePhoto.set(id, sourceUri), PHOTO_SAVE_FAILED),
    remove: () =>
      change(async (id) => {
        await profilePhoto.remove(id);
        return null;
      }, PHOTO_REMOVE_FAILED),
  };
}
