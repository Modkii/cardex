/**
 * Gera uma chapa de tinta (`src/ink/plate.ts`) rodando a sequência do
 * portfólio: a corrente de gotas, 4,5 s de simulação adiantada, a gota
 * principal 400 ms depois e a água assentando. Depois disso, cada `gesture`
 * acorda o fluxo mais uma vez, como um sopro ou uma rolagem no portfólio:
 * é o que estica os anéis em faixas e filamentos.
 *
 * A simulação roda em px do portfólio. `scale` diz quantos pontos de tela
 * vale cada px de lá: com 0,45, uma tela de 390 pontos mostra 867 px de
 * tinta, e os filamentos aparecem inteiros em vez de um pedaço de um anel.
 *
 * O fluxo do portfólio é um campo fixo no documento: cada trecho da página
 * tem a sua corrente. A semente escolhe, além da corrente de gotas, em que
 * trecho dessa água a caixa fica, e com isso a composição da chapa.
 */
import { mulberry32 } from '../../src/ink/inkDots';
import { HERO_DELAY } from '../../src/ink/liveInk';
import { SWAY_AMP, type InkPlate, type LivePlate } from '../../src/ink/plate';

import { inkChain } from './chain';
import { Marbling, SETTLE_TAU } from './marbling';
import { ringChain } from './ringChain';

/** O portfólio adianta isto de simulação antes da primeira pintura. */
export const WARMUP_SECONDS = 4.5;
export { HERO_DELAY };
/** Depois de um gesto a água leva isto para parar (o portfólio usa o mesmo 5 × a constante do fluxo). */
export const SETTLE_SECONDS = SETTLE_TAU * 5;
/** A caixa cai em algum ponto deste quadrado do documento, em px do portfólio. */
export const WATER_SPAN = 8000;
/** As posições são gravadas em quartos de ponto de tela. */
export const PLATE_UNIT = 4;

export interface PlateSpec {
  id: string;
  /** Caixa de referência, em pontos de tela. */
  width: number;
  height: number;
  seed: number;
  /** Pontos de tela por px do portfólio. */
  scale: number;
  /** Altura da gota principal, como fração da caixa. */
  heroAt: number;
  /** Pontos de tinta por 10 × 10 pontos de tela, no miolo da faixa (36 no portfólio). */
  density: number;
  /** Lado de cada ponto de tinta, em pontos de tela. */
  dot: number;
  /** Gestos na água depois que a página abre. */
  gestures: number;
  /** Até onde gravar tinta em volta da caixa, em pontos de tela. Padrão: o balanço do portfólio mais um ponto. */
  margin?: number;
  /**
   * Chapa da tinta ao vivo: para no instante em que a página do portfólio aparece, com a corrente de
   * gotas aberta e antes da gota principal, que o app abre ao vivo (`gestures` não vale aqui).
   */
  live?: boolean;
  /** `ring`: as gotas caem em volta do meio da caixa, e a principal no centro (a borda do nível, `ringChain`). */
  layout?: 'ring';
}

/** Folga em volta da caixa, em pontos de tela: a tinta que o balanço pode trazer de fora. */
export function plateMargin(spec: PlateSpec): number {
  return spec.margin ?? Math.ceil(SWAY_AMP * spec.scale + spec.dot) + 1;
}

/** O canto da caixa na água do portfólio, em px de lá, sorteado pela semente. */
export function waterOrigin(seed: number): { x: number; y: number } {
  const random = mulberry32(seed ^ 0x9e3779b9);
  return { x: random() * WATER_SPAN, y: random() * WATER_SPAN };
}

export function buildPlate(spec: PlateSpec): InkPlate {
  const k = spec.scale;
  const water = { width: spec.width / k, height: spec.height / k };
  const chain = spec.layout === 'ring' ? ringChain(water) : inkChain({ ...water, seed: spec.seed, heroAt: spec.heroAt });
  // A densidade pedida é em pontos de tela; na simulação, cada px vale k pontos de tela.
  const sim = new Marbling({ density: spec.density * k * k, seed: spec.seed });
  const { x: ox, y: oy } = waterOrigin(spec.seed);
  let live: LivePlate | undefined;
  if (chain !== null) {
    for (const drop of chain.settled) sim.sequence(ox + drop.x, oy + drop.y, drop.scale, drop.delay);
    sim.run(WARMUP_SECONDS);
  }
  if (chain !== null && spec.live === true) {
    const { hero } = chain;
    live = { hero: { x: hero.x * k, y: hero.y * k, scale: hero.scale }, water: { x: ox, y: oy }, density: spec.density, seed: spec.seed };
  } else if (chain !== null) {
    sim.run(HERO_DELAY);
    sim.sequence(ox + chain.hero.x, oy + chain.hero.y, chain.hero.scale);
    sim.run(SETTLE_SECONDS);
    for (let i = 0; i < spec.gestures; i++) {
      sim.wake();
      sim.run(SETTLE_SECONDS);
    }
  }

  // Os pontos saem agrupados por gota, na ordem em que as gotas foram pedidas.
  const margin = plateMargin(spec);
  const byDrop: number[][] = Array.from({ length: chain === null ? 0 : chain.settled.length + 1 }, () => []);
  for (let i = 0; i < sim.count; i++) {
    const x = ((sim.x[i] ?? 0) - ox) * k;
    const y = ((sim.y[i] ?? 0) - oy) * k;
    if (x < -margin || y < -margin || x > spec.width + margin || y > spec.height + margin) continue;
    byDrop[sim.group[i] ?? 0]?.push(Math.round(x * PLATE_UNIT), Math.round(y * PLATE_UNIT));
  }
  const dots = byDrop.flat();
  return {
    id: spec.id,
    width: spec.width,
    height: spec.height,
    scale: spec.scale,
    dot: spec.dot,
    unit: PLATE_UNIT,
    margin,
    count: dots.length / 2,
    groups: byDrop.map((drop) => drop.length / 2),
    dots,
    ...(live === undefined ? {} : { live }),
  };
}
