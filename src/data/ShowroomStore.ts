import { emptyShowroom, type ShowroomSlots } from '../showroom/showroom';

/** Os cards que o usuário expõe na showroom. Como a foto de perfil, tem uma versão no aparelho e uma no Supabase. */
export interface ShowroomStore {
  /** Os 15 espaços guardados (vazios quando não há nada). */
  get(userId: string): Promise<(string | null)[]>;
  /** Guarda os 15 espaços no lugar dos anteriores. */
  set(userId: string, slots: ShowroomSlots): Promise<void>;
}

/** Showroom vazia que não guarda nada: para testes que não tratam dela. */
export const noShowroom: ShowroomStore = {
  get: async () => emptyShowroom(),
  set: async () => undefined,
};
