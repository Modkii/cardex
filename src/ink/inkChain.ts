/**
 * A corrente de tinta do fundo, como a do portfólio (`src/site-ink.ts` de lá):
 * poucas gotas, cada uma perto da anterior, de cima a baixo. Todas já estão
 * abertas quando a tela aparece, menos a principal, que abre ao vivo logo
 * depois e empurra as outras. Os números (raio de 140 px, 66% da largura,
 * passos de 140 a 380 px, escalas de 0,8 a 1,3) são os do portfólio.
 *
 * Lá a tinta são partículas que uma gota nova empurra. Aqui o desenho é o
 * shader de `inkShader.ts`, então cada gota leva a lista de quem a empurra:
 * as gotas d'água dela e as gotas de tinta que caíram depois.
 */
import { INK_FRACTION, MAX_DROPS, easeOut, mulberry32, type InkState, type WaterDrop } from './inkDots';

/** Raio, em px, que um anel teria como gota isolada (DEFAULT_PARAMS.bandWidth do portfólio). */
export const BAND_WIDTH = 140;
/** Máximo de gotas de tinta na corrente. */
export const MAX_CHAIN = 4;
/** Segundos que a gota principal leva para abrir (no portfólio: 1 + 0,45 por anel, com 1 anel). */
export const HERO_SECONDS = 1.45;
/** A gota principal espera isto antes de abrir (no portfólio: 400 ms). */
export const HERO_DELAY = 0.4;
/** Cada gota d'água da principal leva isto para abrir. */
const WATER_SECONDS = 0.9;

export interface ChainDrop {
  /** Centro, em px. */
  x: number;
  y: number;
  /** Raio total da gota, em px. */
  radius: number;
  /** false só na gota principal, que abre ao vivo. */
  settled: boolean;
  /** Quem empurra esta gota, na ordem em que caiu. Posição e raio medidos no raio desta gota. */
  pushers: WaterDrop[];
  /** Para cada um de `pushers`: true se é a gota principal, que ainda está abrindo. */
  pusherLive: boolean[];
}

export interface InkChainInput {
  width: number;
  height: number;
  seed: number;
  /** Encolhe os raios e os passos, para caixas menores que a tela. */
  scale?: number;
  /** Altura da gota principal, como fração da caixa. */
  heroAt?: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function clamp01(v: number): number {
  'worklet';
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** As gotas da corrente, na ordem em que caem: as já abertas e, por último, a principal. */
export function inkChain({ width, height, seed, scale = 1, heroAt = 0.28 }: InkChainInput): ChainDrop[] {
  if (width <= 0 || height <= 0) return [];
  const rand = mulberry32(seed);
  const between = (a: number, b: number) => a + rand() * (b - a);
  const radiusFor = (k: number) => (BAND_WIDTH * scale * k) / Math.sqrt(INK_FRACTION);

  const hero = { x: width * 0.66, y: height * heroAt, radius: radiusFor(1.3) };
  // A companheira da principal, mais abaixo e para o outro lado.
  const settled = [
    {
      x: clamp(hero.x - 320 * scale, width * 0.15, width * 0.85),
      y: hero.y + 220 * scale,
      radius: radiusFor(0.8),
    },
  ];
  // Daí para baixo, cada gota nasce perto da anterior, enquanto ainda couber na caixa.
  let anchor = settled[0] ?? hero;
  while (settled.length < MAX_CHAIN - 1) {
    const next = {
      x: clamp(anchor.x + between(-260, 260) * scale, width * 0.12, width * 0.88),
      y: anchor.y + between(140, 380) * scale,
      radius: radiusFor(between(0.8, 1.15)),
    };
    if (next.y - next.radius * 0.5 > height) break;
    settled.push(next);
    anchor = next;
  }

  const order = [...settled, hero];
  return order.map((drop, index) => {
    const later = order.slice(index + 1);
    // As gotas d'água dão o formato de suminagashi; sobram menos vagas para elas em quem é muito empurrado.
    const waterCount = Math.min(2, MAX_DROPS - later.length);
    const pushers: WaterDrop[] = [];
    const pusherLive: boolean[] = [];
    for (let i = 0; i < waterCount; i++) {
      const angle = ((i + rand()) / waterCount) * Math.PI * 2;
      const dist = 0.35 + rand() * 0.5;
      pushers.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, r: 0.1 + rand() * 0.2 });
      pusherLive.push(false);
    }
    for (const other of later) {
      pushers.push({
        x: (other.x - drop.x) / drop.radius,
        y: (other.y - drop.y) / drop.radius,
        r: other.radius / drop.radius,
      });
      pusherLive.push(other === hero);
    }
    return { x: drop.x, y: drop.y, radius: drop.radius, settled: drop !== hero, pushers, pusherLive };
  });
}

/** Quanto a gota principal já abriu no instante `t` (segundos; Infinity = aberta). */
export function heroSpread(t: number): number {
  'worklet';
  return easeOut(clamp01((t - HERO_DELAY) / HERO_SECONDS));
}

/** Estado de uma gota da corrente no instante `t` (segundos; Infinity = quadro final, parado). */
export function chainState(drop: ChainDrop, t: number): InkState {
  'worklet';
  const live = heroSpread(t);
  const dropRadii: number[] = [];
  for (let k = 0; k < MAX_DROPS; k++) {
    const pusher = drop.pushers[k];
    if (pusher === undefined) {
      dropRadii.push(0);
    } else if (drop.settled) {
      dropRadii.push(drop.pusherLive[k] ? pusher.r * live : pusher.r);
    } else {
      // As gotas d'água da principal caem uma depois da outra, com ela já quase aberta.
      const start = HERO_DELAY + HERO_SECONDS * (0.6 + 0.3 * k);
      dropRadii.push(pusher.r * easeOut(clamp01((t - start) / WATER_SECONDS)));
    }
  }
  return { spread: drop.settled ? 1 : live, dropRadii };
}
