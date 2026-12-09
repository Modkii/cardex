import type { NewSighting, Sighting } from '../domain/types';

export interface SightingsRepository {
  /** Capturas do usuário, da mais recente para a mais antiga. */
  list(userId: string): Promise<Sighting[]>;
  /** Guarda a foto (já reduzida) e a captura. */
  add(userId: string, input: NewSighting): Promise<Sighting>;
  /**
   * Apaga a captura e a foto dela. Lança se a captura não pôde ser apagada (sem
   * rede, ou `DeleteRefusedError` quando o banco recusa). Captura que já não
   * existe conta como apagada.
   */
  remove(userId: string, id: string): Promise<void>;
}

/**
 * O banco não deixou apagar a captura: no Supabase, falta a permissão de apagar
 * (a migration `sightings_delete_own`, que o Gabriel roda no painel). Sem o
 * `grant`, o banco responde 42501; sem a política, ele não apaga nada.
 */
export class DeleteRefusedError extends Error {
  constructor() {
    super('o banco não deixou apagar a captura');
    this.name = 'DeleteRefusedError';
  }
}
