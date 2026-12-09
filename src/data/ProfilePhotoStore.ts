/** Lado maior da foto de perfil guardada, em pixels: ela aparece pequena, num círculo. */
export const AVATAR_EDGE = 512;

/** Foto de perfil do usuário. Como as capturas, tem uma versão no aparelho e uma no Supabase. */
export interface ProfilePhotoStore {
  /** URI para exibir a foto, ou null se o usuário não tem uma. */
  get(userId: string): Promise<string | null>;
  /** Reduz a foto, guarda no lugar da anterior e devolve a URI para exibir. */
  set(userId: string, sourceUri: string): Promise<string>;
  /** Apaga a foto: o perfil volta ao avatar padrão. */
  remove(userId: string): Promise<void>;
}

/** Sem foto e sem guardar nada: para testes que não tratam do perfil. */
export const noProfilePhoto: ProfilePhotoStore = {
  get: async () => null,
  set: async (_userId, sourceUri) => sourceUri,
  remove: async () => undefined,
};
