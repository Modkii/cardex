/**
 * A água do portfólio (`src/ink/engine.ts` e `shaders.ts` de lá): o tamanho
 * e o perfil de uma gota, e o fluxo sem divergência (rotacional de simplex
 * noise) que marmoriza os anéis em faixas e filamentos. Os números são os de
 * lá, em px do portfólio.
 *
 * Duas simulações usam estas contas: a que gera as chapas no Node
 * (`scripts/ink/marbling.ts`) e a que roda no app, ao vivo (`liveInk.ts`).
 */
import { INK_FRACTION } from './inkDots';
import { snoise3 } from './noise';

// Guardadas no módulo: no Jest, buscar `Math` no global a cada chamada deixa a simulação muito mais lenta.
const { sqrt, max, min, floor } = Math;

/** Raio, em px, que um anel teria como gota isolada (`DEFAULT_PARAMS.bandWidth`). */
export const BAND_WIDTH = 140;
/** Segundos que uma gota leva para abrir (1 + 0,45 por anel, com 1 anel). */
export const DROP_SECONDS = 1.45;
/** O fluxo que marmoriza decai com esta constante (s) depois de cada gesto. */
export const SETTLE_TAU = 6;
/** O tempo do ruído avança isto por segundo. */
export const NOISE_SPEED = 0.05;
/** Fluxo: uma escala grande e alongada na horizontal (faixas) e uma pequena (ondulação). */
const FLOW_LARGE = 18;
const LARGE_SCALE = 1 / 760;
const LARGE_STRETCH = 0.45;
const FLOW_SMALL = 2.5;
const SMALL_SCALE = 1 / 240;
/** Abaixo disto o fluxo não move ninguém de forma visível, e a conta é pulada. */
export const STILL = 0.003;
/** Halo: 8% da tinta do anel cai logo fora da borda. */
export const HALO_FRACTION = 0.08;
/** Subdivisões do disco novo de cada passo, para o perfil do anel ficar liso. */
export const SPAWN_SUBSTEPS = 4;
const CDF_SAMPLES = 1024;

/** Raio total de uma gota de escala `scale`: cobre a faixa de tinta e a água do centro. */
export function dropRadius(scale: number): number {
  return (BAND_WIDTH * scale) / sqrt(INK_FRACTION);
}

/**
 * Fração acumulada da tinta de uma gota até o raio final x (0 a 1), em
 * `CDF_SAMPLES + 1` amostras. Em área (a = x²), a água fica no começo (o
 * centro abre limpo) e a faixa tem miolo cheio e borda curta: 1 − (2t − 1)^6.
 */
export function ringCdf(): Float64Array {
  const table = new Float64Array(CDF_SAMPLES + 1);
  const water = 1 - INK_FRACTION;
  let acc = 0;
  for (let i = 1; i <= CDF_SAMPLES; i++) {
    const x = i / CDF_SAMPLES;
    // Só um anel por gota, como no portfólio: a área inteira é um par água/tinta.
    const u = min(x * x, 1);
    const t = u < water ? 0 : (u - water) / INK_FRACTION;
    const rho = t > 0 ? 1 - (2 * t - 1) ** 6 : 0;
    acc += rho * x;
    table[i] = acc;
  }
  for (let i = 1; i <= CDF_SAMPLES; i++) table[i] = (table[i] ?? 0) / acc;
  return table;
}

export function lookup(table: Float64Array, x: number): number {
  const f = min(1, max(0, x)) * CDF_SAMPLES;
  const i = min(floor(f), CDF_SAMPLES - 1);
  const a = table[i] ?? 0;
  return a + ((table[i + 1] ?? a) - a) * (f - i);
}

/** A tabela pronta: é a mesma para toda gota. */
export const RING_CDF = ringCdf();

/**
 * Velocidade da água em (x, y), em px/s, para `amount` de fluxo (0 a 1):
 * rotacional de um campo de ruído, em duas escalas. Por não ter divergência,
 * a densidade dos pontos não muda com o movimento: as faixas só esticam.
 */
export function flowVelocity(x: number, y: number, noiseTime: number, amount: number, out: { x: number; y: number }): void {
  if (amount === 0) {
    out.x = 0;
    out.y = 0;
    return;
  }
  // Escala grande, com o domínio mais curto em x: as estruturas alongam na horizontal.
  const e1 = 0.002;
  const sx = LARGE_SCALE * LARGE_STRETCH;
  const sy = LARGE_SCALE;
  let qx = x * sx;
  let qy = y * sy;
  let nx = snoise3(qx + e1, qy, noiseTime) - snoise3(qx - e1, qy, noiseTime);
  let ny = snoise3(qx, qy + e1, noiseTime) - snoise3(qx, qy - e1, noiseTime);
  const large = (FLOW_LARGE * amount) / (2 * e1 * sy);
  let vx = large * ny * sy;
  let vy = -large * nx * sx;

  const e2 = 0.004;
  const t2 = noiseTime * 1.7 + 5;
  qx = (x + 1300) * SMALL_SCALE;
  qy = (y + 1300) * SMALL_SCALE;
  nx = snoise3(qx + e2, qy, t2) - snoise3(qx - e2, qy, t2);
  ny = snoise3(qx, qy + e2, t2) - snoise3(qx, qy - e2, t2);
  const small = (FLOW_SMALL * amount) / (2 * e2);
  vx += small * ny;
  vy -= small * nx;

  out.x = vx;
  out.y = vy;
}
