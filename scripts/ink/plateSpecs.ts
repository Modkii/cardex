import { RARITY_ORDER, rarityMeta } from '../../src/domain/rarity';
import type { Rarity } from '../../src/domain/types';
import { CARD_BOX, cardPlateId, cardSway, type CardPlateKind } from '../../src/ink/cardInk';
import { GRID_PAD } from '../../src/ink/liveInk';
import { RING_BOX, ringPlateId } from '../../src/ink/ringInk';
import { SCENE_HEIGHT, SCENE_WIDTH } from '../../src/scene/sceneConfig';

import type { PlateSpec } from './buildPlate';

/**
 * A tinta ao vivo do mostruário, a única fora dos cards: as abas não têm mais
 * fundo de tinta (o Gabriel pediu o app mais limpo em 2026-12-09). A caixa é a
 * da cena (390 × 330, o app ajusta à largura da tela), com a densidade do
 * portfólio no desktop. A chapa para quando as gotas da corrente já abriram, e
 * o app abre a gota principal atrás do carro e continua a simulação
 * (`LiveInkBackdrop`); a silhueta esconde o meio e os anéis saem em volta. A
 * semente escolhe a composição, olhando o desenho de várias com o carro por
 * cima; a margem é até onde a simulação acompanha a tinta (`GRID_PAD`).
 */
const SHOWCASE_SPEC: PlateSpec = {
  id: 'mostruario',
  width: SCENE_WIDTH,
  height: SCENE_HEIGHT,
  density: 36,
  dot: 1.3,
  seed: 4,
  scale: 0.36,
  heroAt: 0.5,
  gestures: 0,
  margin: GRID_PAD,
  live: true,
};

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

/**
 * A tinta da borda do nível (spec, 12.4): a caixa do círculo mostra 680 px da
 * água do portfólio, e as gotas caem em volta do meio (`ringChain`), para a
 * principal empurrar a tinta em faixas em volta da foto. O Gabriel pediu mais
 * tinta que a da primeira borda (o quadro encolhido): mais pontos por área que
 * o quadro da mesma raridade, o ponto no tamanho cheio do card e um gesto só,
 * para as faixas não se desmancharem em pontos soltos. Os números saíram de
 * olhar a chapa desenhada no computador.
 */
export const RING_WATER = 680;

/**
 * Na borda, cada raridade usa a semente do card, menos a Mítica: com a do card,
 * a borda mais alta mostrava menos tinta que a Exótica. A 8 foi a mais cheia,
 * com as quatro cores em volta da foto.
 */
const MITICO_RING_SEED = 8;

function ringSpec(rarity: Rarity): PlateSpec {
  const { intensity } = rarityMeta(rarity);
  const dot = Math.round((1.2 + 0.3 * intensity) * 100) / 100;
  return {
    id: ringPlateId(rarity),
    width: RING_BOX,
    height: RING_BOX,
    seed: rarity === 'mitico' ? MITICO_RING_SEED : CARD_COMPOSITIONS[rarity].seed,
    heroAt: 0.5,
    scale: RING_BOX / RING_WATER,
    density: Math.round(30 + 18 * intensity),
    dot,
    gestures: 1,
    margin: Math.ceil(cardSway(intensity, RING_BOX, RING_BOX).amplitude + dot) + 1,
    layout: 'ring',
  };
}

export const PLATE_SPECS: PlateSpec[] = [
  SHOWCASE_SPEC,
  ...RARITY_ORDER.flatMap((rarity) => [cardSpec('quadro', rarity), cardSpec('card', rarity), ringSpec(rarity)]),
];
