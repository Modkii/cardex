/**
 * Parâmetros e linha do tempo da tinta suminagashi, portados do motor de
 * tinta do portfólio.
 *
 * A gota de tinta é um disco em que `rings` pares tinta/água se alternam em
 * área: a = x² percorre os pares, a água fica no começo de cada par e cada
 * faixa de tinta tem miolo cheio e borda curta (1 − (2t − 1)^6). Enquanto a
 * gota abre, todo ponto a distância d do centro vai para sqrt(d² + r²): o
 * anel de fora nasce primeiro e é empurrado pelos de dentro. Depois caem
 * gotas d'água, que só empurram (a mesma deformação, sem tinta) e dão ao
 * padrão o formato do suminagashi. O desenho em si acontece na GPU
 * (`inkShader.ts`); aqui fica só o que é regra e dá para testar.
 */

/** Água/tinta em raio dentro de cada par (do portfólio: WATER_RATIO = 0.7) */
const WATER_RATIO = 0.7;
/** Fração da área de cada par que é tinta */
export const INK_FRACTION = 1 / (1 + WATER_RATIO * WATER_RATIO);

/** Segundos (no relógio escalado) que a gota de tinta leva para abrir */
export const EXPAND_SECONDS = 0.8;
/** Intervalo entre o começo de uma gota d'água e a seguinte */
export const DROP_GAP = 0.3;
/** Duração de cada gota d'água */
export const DROP_SECONDS = 0.5;
/** Máximo de gotas d'água (tamanho do uniform no shader) */
export const MAX_DROPS = 4;

export interface InkParams {
  /** Pares tinta/água da gota */
  rings: number;
  /** Fração das células da grade que recebem ponto no miolo de cada faixa (0–1) */
  density: number;
  /** Raio do ponto em px */
  dotRadius: number;
  /** Espaçamento da grade de pontos em px */
  cell: number;
  /** Amplitude do balanço da água, como fração do raio da gota */
  sway: number;
  /** Velocidade do relógio da tinta */
  speed: number;
  /** Gotas d'água que deformam os anéis */
  dropCount: number;
}

export interface WaterDrop {
  /** Centro, normalizado pelo raio da gota de tinta */
  x: number;
  y: number;
  /** Raio final, normalizado */
  r: number;
}

export interface InkState {
  /** Quanto a gota de tinta já abriu, 0–1 */
  spread: number;
  /** Raio atual de cada gota d'água (normalizado), sempre MAX_DROPS entradas */
  dropRadii: number[];
}

export function ringCount(intensity: number): number {
  return Math.round(3 + intensity * 7);
}

/** Velocidade do relógio da tinta: 0.2 (comum) a 1.0 (mítico). */
export function inkSpeed(intensity: number): number {
  return 0.2 + intensity * 0.8;
}

export function inkParams(intensity: number): InkParams {
  return {
    rings: ringCount(intensity),
    // O formato suminagashi tem prioridade sobre a intensidade: mesmo o Comum
    // tem anéis densos o bastante para ler como tinta.
    density: 0.7 + 0.3 * intensity,
    dotRadius: (1.4 + intensity) / 2,
    cell: 2.8,
    sway: 0.015 + 0.02 * intensity,
    speed: inkSpeed(intensity),
    dropCount: 2 + Math.round(intensity * 2),
  };
}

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

/** Gotas d'água determinísticas pelo seed, dentro do anel 0.35–0.85 do raio. */
export function waterDrops({ intensity, seed }: { intensity: number; seed: number }): WaterDrop[] {
  const rand = mulberry32(seed);
  const count = inkParams(intensity).dropCount;
  const drops: WaterDrop[] = [];
  for (let i = 0; i < count; i++) {
    // Ângulos espalhados: um por setor, com variação, para as gotas não se amontoarem.
    const angle = ((i + rand()) / count) * Math.PI * 2;
    const dist = 0.35 + rand() * 0.5;
    const r = 0.1 + rand() * 0.2;
    drops.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, r });
  }
  return drops;
}

export function easeOut(t: number): number {
  'worklet';
  return 1 - (1 - t) ** 3;
}

function clamp01(v: number): number {
  'worklet';
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Duração total da animação de entrada, no relógio escalado. */
export function inkDuration(dropCount: number): number {
  'worklet';
  return dropCount === 0 ? EXPAND_SECONDS : EXPAND_SECONDS + (dropCount - 1) * DROP_GAP + DROP_SECONDS;
}

/** Estado da tinta no instante `t` (segundos do relógio escalado; Infinity = final). */
export function inkState(t: number, drops: WaterDrop[]): InkState {
  'worklet';
  const spread = easeOut(clamp01(t / EXPAND_SECONDS));
  const dropRadii: number[] = [];
  for (let k = 0; k < MAX_DROPS; k++) {
    const drop = drops[k];
    if (drop === undefined) {
      dropRadii.push(0);
      continue;
    }
    const start = EXPAND_SECONDS + k * DROP_GAP;
    dropRadii.push(drop.r * easeOut(clamp01((t - start) / DROP_SECONDS)));
  }
  return { spread, dropRadii };
}
