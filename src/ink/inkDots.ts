/**
 * Contas do motor de tinta do portfólio que a simulação das chapas
 * (`scripts/ink/`) e a cena de pontos (`scripts/scene/`) usam.
 */

/** Água/tinta em raio dentro de cada par de anéis (do portfólio: WATER_RATIO = 0.7) */
const WATER_RATIO = 0.7;
/** Fração da área de cada par que é tinta */
export const INK_FRACTION = 1 / (1 + WATER_RATIO * WATER_RATIO);

/** PRNG determinístico de 32 bits (mulberry32), devolve [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A gota abre depressa e desacelera no fim. */
export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}
