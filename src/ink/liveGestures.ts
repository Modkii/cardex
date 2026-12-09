/**
 * Os gestos que mexem na tinta ao vivo da tela Cardex, como no portfólio: a
 * rolagem da página acorda a água (`LiveInk.scroll`) e um toque solta uma gota.
 */

/** Uma leitura da rolagem: onde a página estava (pontos) e quando (ms). */
export interface ScrollSample {
  offset: number;
  at: number;
}

/**
 * A velocidade da rolagem entre duas leituras, em pontos por segundo; null
 * quando ainda não dá para saber (a primeira leitura, ou duas no mesmo
 * instante, ou números que não são números). Leituras muito espaçadas são de
 * outra rolagem: a velocidade delas não diz nada sobre esta.
 */
export function scrollVelocity(previous: ScrollSample | null, current: ScrollSample): number | null {
  if (previous === null) return null;
  const dt = (current.at - previous.at) / 1000;
  const dy = current.offset - previous.offset;
  if (!Number.isFinite(dt) || !Number.isFinite(dy) || dt <= 0 || dt > MAX_GAP) return null;
  return dy / dt;
}

/** Duas leituras com mais que isto de distância (s) não são da mesma rolagem. */
const MAX_GAP = 0.5;

/** Do portfólio: a gota de um toque tem de 0,7 a 1,3 do tamanho de uma gota comum. */
export function tapDropScale(random: number): number {
  const r = Number.isFinite(random) ? Math.min(1, Math.max(0, random)) : 0.5;
  return 0.7 + r * 0.6;
}
