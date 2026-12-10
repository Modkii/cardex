/**
 * Os movimentos próprios da abertura (spec, 13.4). A ida da logo para o carro
 * é a troca da cena (`src/scene/morph.ts`); aqui ficam o começo (os pontos
 * espalhados pela tela) e o fim sem carro (os pontos indo para fora e sumindo).
 */
import { mulberry32 } from '@/ink/inkDots';
import type { DotArray } from '@/scene/morph';

/** Tamanho dos pontos espalhados, antes de escorrerem para a logo: quase nada. */
const SCATTER_SIZE = 0.05;

/**
 * Cada ponto nasce num lugar sorteado da caixa `width` × `height` (em unidades),
 * quase sem tamanho, em `out` (trios). Sempre o mesmo espalhado para a mesma semente.
 * Roda uma vez, no JavaScript, antes do primeiro quadro.
 */
export function scatterDots(count: number, width: number, height: number, seed: number, out: DotArray): void {
  const random = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    out[i * 3] = random() * width;
    out[i * 3 + 1] = random() * height;
    out[i * 3 + 2] = SCATTER_SIZE;
  }
}

/**
 * O alvo de cada ponto ao se dissolver, em `out` (trios): ele mesmo, `distance`
 * unidades mais longe do centro dos pontos, com tamanho 0. Um ponto no centro
 * exato sai para a direita.
 */
export function planDissolve(from: DotArray, count: number, distance: number, out: DotArray): void {
  'worklet';
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < count; i++) {
    cx += from[i * 3];
    cy += from[i * 3 + 1];
  }
  cx /= count;
  cy /= count;
  for (let i = 0; i < count; i++) {
    const x = from[i * 3];
    const y = from[i * 3 + 1];
    const len = Math.hypot(x - cx, y - cy);
    const dx = len > 1e-6 ? (x - cx) / len : 1;
    const dy = len > 1e-6 ? (y - cy) / len : 0;
    out[i * 3] = x + dx * distance;
    out[i * 3 + 1] = y + dy * distance;
    out[i * 3 + 2] = 0;
  }
}
