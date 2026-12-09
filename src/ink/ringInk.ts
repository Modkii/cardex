/**
 * A tinta da borda do nível, em volta da foto de perfil (spec, 12.4): uma
 * chapa por raridade feita para um círculo (`scripts/ink/plateSpecs.ts`,
 * `ringChain`), com a foto opaca no meio.
 */
import type { Rarity } from '../domain/types';

/** Lado, em pontos de tela, do círculo da borda; a foto (72) fica no meio. */
export const RING_BOX = 136;

/** O nome da chapa da borda de uma raridade (ex.: `anelComum`, `anelMitico`). */
export function ringPlateId(rarity: Rarity): string {
  return `anel${rarity.charAt(0).toUpperCase()}${rarity.slice(1)}`;
}
