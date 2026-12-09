/**
 * Os pontos soltos da troca de veículo: quando um ponto do carro começa a
 * viajar para a forma nova, alguns pontos a mais se soltam ali, vão um pouco
 * para fora do carro e somem encolhendo (o Gabriel pediu em 2026-12-09: "tudo
 * muito sutil, nada extremo").
 *
 * São pontos a mais, desenhados por cima dos 5.000 do carro. Como em `morph.ts`,
 * tudo roda na thread de UI e escreve em arrays já alocados.
 *
 * Sem valor padrão nos parâmetros: na thread de UI, o padrão é lido antes de as
 * constantes do módulo existirem, e o worklet quebra (`worklets.test.ts`).
 */
import { MORPH_SECONDS, type DotArray } from './morph';

/** Quantos pontos a mais cada troca solta. */
export const SPARK_COUNT = 150;
/** Campos de cada ponto solto no plano: origem x e y, direção x e y, distância, saída (s), vida (s), tamanho. */
export const SPARK_STRIDE = 8;
/** Quanto cada um anda até sumir, em unidades da cena (o carro tem até 350 de largura). */
export const SPARK_DISTANCE = { min: 8, max: 30 } as const;
/** Quanto tempo cada um dura, em segundos. Com a saída mais tardia, todos somem antes do fim da troca. */
export const SPARK_LIFE = { min: 0.5, max: 0.9 } as const;
/** O ponto solto nasce do tamanho do ponto do carro de onde sai. */
const SPARK_SIZE = 1;
/** Quanto a direção pode se desviar da que sai do centro do carro, em radianos, para cada lado. */
const SPREAD = 0.6;
/**
 * Cada ponto solto escolhe, entre estes tantos pontos do carro, o mais perto da
 * borda: saindo do meio, ele sumiria entre os outros pontos sem ninguém ver.
 */
const CANDIDATES = 4;

/** Um número de 0 a 1 que parece sorteado, sempre o mesmo para o mesmo k e a mesma semente. */
function hash(k: number, seed: number): number {
  'worklet';
  const h = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453;
  return h - Math.floor(h);
}

/**
 * Planeja os pontos soltos de uma troca. `from` são os trios do carro que sai e
 * `delay` é o atraso de saída de cada ponto (de `planMorph`). `phases` são os
 * ângulos sorteados do toque: cada troca solta um desenho diferente.
 */
export function planSparks(
  from: DotArray,
  delay: DotArray,
  count: number,
  phases: readonly number[],
  sparks: DotArray,
): void {
  'worklet';
  let cx = 0;
  let cy = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = from[i * 3];
    const y = from[i * 3 + 1];
    cx += x;
    cy += y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  cx /= count;
  cy /= count;
  const halfWidth = Math.max(1, (maxX - minX) / 2);
  const halfHeight = Math.max(1, (maxY - minY) / 2);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  // Os pontos do carro estão em faixas da esquerda para a direita: o primeiro candidato de cada
  // ponto solto vem espalhado pela ordem, para os soltos cobrirem o carro todo; os outros, sorteados.
  const offset = phases[0] / (Math.PI * 2);
  for (let k = 0; k < SPARK_COUNT; k++) {
    let i = Math.floor((((k + offset) / SPARK_COUNT) % 1) * count) % count;
    let edge = Math.max(Math.abs(from[i * 3] - midX) / halfWidth, Math.abs(from[i * 3 + 1] - midY) / halfHeight);
    for (let c = 1; c < CANDIDATES; c++) {
      const j = Math.floor(hash(k * CANDIDATES + c, phases[0]) * count) % count;
      const e = Math.max(Math.abs(from[j * 3] - midX) / halfWidth, Math.abs(from[j * 3 + 1] - midY) / halfHeight);
      if (e > edge) {
        edge = e;
        i = j;
      }
    }
    const x = from[i * 3];
    const y = from[i * 3 + 1];
    const angle = Math.atan2(y - cy, x - cx) + (hash(k, phases[1]) * 2 - 1) * SPREAD;
    const s = k * SPARK_STRIDE;
    sparks[s] = x;
    sparks[s + 1] = y;
    sparks[s + 2] = Math.cos(angle);
    sparks[s + 3] = Math.sin(angle);
    sparks[s + 4] = SPARK_DISTANCE.min + (SPARK_DISTANCE.max - SPARK_DISTANCE.min) * hash(k, phases[2]);
    sparks[s + 5] = delay[i] * MORPH_SECONDS;
    sparks[s + 6] = SPARK_LIFE.min + (SPARK_LIFE.max - SPARK_LIFE.min) * hash(k, phases[3]);
    sparks[s + 7] = from[i * 3 + 2] * SPARK_SIZE;
  }
}

/**
 * Posição e tamanho de cada ponto solto `elapsed` segundos depois do começo da
 * troca, em `out` (trios). Fora da vida dele, o tamanho é 0 (não aparece).
 */
export function sparkStep(elapsed: number, sparks: DotArray, out: DotArray): void {
  'worklet';
  for (let k = 0; k < SPARK_COUNT; k++) {
    const s = k * SPARK_STRIDE;
    const t = (elapsed - sparks[s + 5]) / sparks[s + 6];
    const o = k * 3;
    if (!(t > 0 && t < 1)) {
      out[o] = sparks[s];
      out[o + 1] = sparks[s + 1];
      out[o + 2] = 0;
      continue;
    }
    // Sai depressa e vai parando, como um respingo; encolhe devagar no começo e some no fim.
    const e = 1 - (1 - t) * (1 - t);
    out[o] = sparks[s] + sparks[s + 2] * sparks[s + 4] * e;
    out[o + 1] = sparks[s + 1] + sparks[s + 3] * sparks[s + 4] * e;
    out[o + 2] = sparks[s + 7] * Math.sqrt(1 - t);
  }
}
