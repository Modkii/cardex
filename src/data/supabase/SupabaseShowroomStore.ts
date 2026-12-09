import { parseShowroom, type ShowroomSlots } from '../../showroom/showroom';
import type { ShowroomStore } from '../ShowroomStore';

/** O que a showroom precisa do Supabase. O adaptador real está em `showroomGateway.ts`. */
export interface ShowroomGateway {
  /** A showroom guardada nos dados do usuário logado no Supabase Auth, como veio (ou null). */
  readShowroom(): Promise<unknown>;
  saveShowroom(slots: (string | null)[]): Promise<void>;
}

/**
 * Showroom no Supabase: os 15 IDs ficam nos dados do usuário logado no Supabase Auth
 * (`showroom`), junto do nome e da foto de perfil. Assim não precisa de tabela nem de SQL.
 * O `userId` não é usado: os dados são sempre os do usuário da sessão.
 */
export class SupabaseShowroomStore implements ShowroomStore {
  constructor(private readonly gateway: ShowroomGateway) {}

  async get(_userId: string): Promise<(string | null)[]> {
    return parseShowroom(await this.gateway.readShowroom());
  }

  async set(_userId: string, slots: ShowroomSlots): Promise<void> {
    await this.gateway.saveShowroom(parseShowroom(slots));
  }
}
