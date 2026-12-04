import type { NewSighting, Sighting } from '../domain/types';

export interface SightingsRepository {
  /** Capturas do usuário, da mais recente para a mais antiga. */
  list(userId: string): Promise<Sighting[]>;
  /** Guarda a foto (já reduzida) e a captura. */
  add(userId: string, input: NewSighting): Promise<Sighting>;
}
