import { RARITY_ORDER, rarityMeta } from '../../src/domain/rarity';
import type { Rarity } from '../../src/domain/types';
import { CARD_BOX, cardPlateId, cardSway, type CardPlateKind } from '../../src/ink/cardInk';
import { GRID_PAD } from '../../src/ink/liveInk';

import type { PlateSpec } from './buildPlate';

/**
 * Os fundos de tela. Todos para 390 pontos de largura (o app ajusta à tela),
 * com a densidade padrão do portfólio. A semente só escolhe a composição (a
 * corrente de gotas e o trecho da água), escolhida olhando o desenho de várias.
 */
const BASE = { width: 390, density: 36, dot: 1.3, gestures: 2 };

const SCREEN_SPECS: PlateSpec[] = [
  // Fundos de tela inteira: altos o bastante para qualquer celular.
  { ...BASE, id: 'perfil', height: 960, seed: 15, scale: 0.45, heroAt: 0.28 },
  { ...BASE, id: 'colecao', height: 960, seed: 21, scale: 0.45, heroAt: 0.28 },
  // A tela Cardex, ao vivo: a chapa para quando a página do portfólio aparece, e o app abre a gota
  // principal e continua a simulação (`LiveInkBackdrop`). A tinta menor que a dos outros fundos cabe
  // mais gotas na tela, de cima a baixo; a margem é até onde a simulação acompanha a tinta (`GRID_PAD`).
  { ...BASE, id: 'cardex', height: 960, seed: 12, scale: 0.36, heroAt: 0.24, gestures: 0, margin: GRID_PAD, live: true },
];

/**
 * A tinta dos cards: uma composição por raridade em dois tamanhos (`CARD_BOX`),
 * o quadro da grade e o card aberto. Os dois mostram a mesma largura do
 * portfólio, em px: três ou quatro gotas marmorizadas em volta da foto.
 */
export const CARD_WATER = 700;

/**
 * A composição de cada raridade: a semente e a altura da gota principal. Num
 * card cabem três gotas; a do Mítico começa mais em cima para caberem quatro,
 * uma para cada cor dele (escolhida entre as sementes em que as quatro aparecem
 * em volta da foto).
 */
const CARD_COMPOSITIONS: Record<Rarity, { seed: number; heroAt: number }> = {
  comum: { seed: 3, heroAt: 0.28 },
  raro: { seed: 6, heroAt: 0.28 },
  epico: { seed: 2, heroAt: 0.28 },
  lendario: { seed: 1, heroAt: 0.28 },
  exotico: { seed: 5, heroAt: 0.28 },
  mitico: { seed: 50, heroAt: 0.14 },
};

function cardSpec(kind: CardPlateKind, rarity: Rarity): PlateSpec {
  const { intensity } = rarityMeta(rarity);
  const box = CARD_BOX[kind];
  // A intensidade da raridade define a quantidade de tinta: a densidade vai de 25 a 44
  // (o portfólio usa 20 no celular e 36 no desktop) e o ponto de 1,24 a 1,5 ponto de tela.
  const dot = Math.round((1.2 + 0.3 * intensity) * 100) / 100;
  return {
    id: cardPlateId(kind, rarity),
    width: box,
    height: box,
    ...CARD_COMPOSITIONS[rarity],
    scale: box / CARD_WATER,
    density: Math.round(22 + 22 * intensity),
    dot,
    gestures: 2,
    // O card balança mais que a página do portfólio: grava tinta até onde esse balanço alcança.
    margin: Math.ceil(cardSway(intensity, box, box).amplitude + dot) + 1,
  };
}

export const PLATE_SPECS: PlateSpec[] = [
  ...SCREEN_SPECS,
  ...RARITY_ORDER.flatMap((rarity) => [cardSpec('quadro', rarity), cardSpec('card', rarity)]),
];
