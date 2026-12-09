/**
 * A corrente de tinta de uma caixa, como a `seedChain` do portfólio
 * (`src/site-ink.ts` de lá): uma companheira da gota principal, depois gotas
 * de cima a baixo, cada uma perto da anterior, e por último a principal, a
 * 66% da largura. Os números (320 e 220 px, passos de 140 a 380 px, escalas
 * de 0,8 a 1,3, atrasos de 0,2 s mais 0,25 s por gota) são os de lá, em px
 * do portfólio: para uma tinta menor, a caixa é que cresce (veja `buildPlate`).
 */
import { mulberry32 } from '../../src/ink/inkDots';

import { dropRadius } from './marbling';

/** Tamanho da gota principal e da companheira dela. */
export const HERO_SCALE = 1.3;
export const COMPANION_SCALE = 0.8;
/** Máximo de gotas na corrente, contando a principal. */
export const MAX_CHAIN = 10;

export interface ChainDrop {
  /** Centro, em px. */
  x: number;
  y: number;
  /** Tamanho da gota: 1 é a faixa de 140 px do portfólio. */
  scale: number;
  /** Segundos depois do começo em que a gota cai. */
  delay: number;
}

export interface InkChain {
  /** As gotas que já estão abertas quando a tela aparece, na ordem em que caem. */
  settled: ChainDrop[];
  /** A gota principal, que no portfólio abre por último, com a página já na tela. */
  hero: ChainDrop;
}

export interface InkChainInput {
  width: number;
  height: number;
  seed: number;
  /** Altura da gota principal, como fração da caixa. */
  heroAt?: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function inkChain({ width, height, seed, heroAt = 0.28 }: InkChainInput): InkChain | null {
  if (width <= 0 || height <= 0) return null;
  const rand = mulberry32(seed);
  const between = (a: number, b: number) => a + rand() * (b - a);

  const hero: ChainDrop = { x: width * 0.66, y: height * heroAt, scale: HERO_SCALE, delay: 0 };
  const settled: ChainDrop[] = [
    { x: clamp(hero.x - 320, width * 0.15, width * 0.85), y: hero.y + 220, scale: COMPANION_SCALE, delay: 0 },
  ];
  let anchor = settled[0] ?? hero;
  let delay = 0.2;
  while (settled.length < MAX_CHAIN - 1) {
    const next: ChainDrop = {
      x: clamp(anchor.x + between(-260, 260), width * 0.12, width * 0.88),
      y: anchor.y + between(140, 380),
      scale: between(0.8, 1.15),
      delay,
    };
    if (next.y - dropRadius(next.scale) * 0.5 > height) break;
    settled.push(next);
    anchor = next;
    delay += 0.25;
  }
  return { settled, hero };
}
