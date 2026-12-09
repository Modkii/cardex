import { RARITY_ORDER, rarityMeta } from '../../src/domain/rarity';
import { CARD_BOX, cardPlateId, cardSway } from '../../src/ink/cardInk';
import { RING_BOX, ringPlateId } from '../../src/ink/ringInk';
import { SCENE_HEIGHT, SCENE_WIDTH } from '../../src/scene/sceneConfig';

import { inkChain } from './chain';
import { CARD_WATER, PLATE_SPECS, RING_WATER } from './plateSpecs';

const byId = new Map(PLATE_SPECS.map((spec) => [spec.id, spec]));

describe('PLATE_SPECS', () => {
  test('sem fundos de tela: a tinta ao vivo do mostruário, duas chapas por raridade (quadro e card) e a da borda do nível', () => {
    const cards = RARITY_ORDER.flatMap((rarity) => [cardPlateId('quadro', rarity), cardPlateId('card', rarity), ringPlateId(rarity)]);
    expect(PLATE_SPECS.map((s) => s.id).sort()).toEqual(['mostruario', ...cards].sort());
  });

  test('o mostruário é a única chapa ao vivo: do tamanho da cena, com a gota principal atrás do carro', () => {
    const live = PLATE_SPECS.filter((spec) => spec.live === true).map((spec) => spec.id);
    expect(live).toEqual(['mostruario']);
    const spec = byId.get('mostruario');
    if (!spec) throw new Error('chapa faltando');
    expect([spec.width, spec.height]).toEqual([SCENE_WIDTH, SCENE_HEIGHT]);
    expect(spec.density).toBe(36);
    expect(spec.scale).toBe(0.36);
    // O carro ocupa o meio da cena: a gota principal abre atrás dele e os anéis saem em volta.
    expect(spec.heroAt).toBe(0.5);
    expect(spec.margin).toBe(48);
    expect(spec.gestures).toBe(0);
  });

  test.each(RARITY_ORDER)('%s: o quadro e o card mostram a mesma tinta, um em miniatura do outro', (rarity) => {
    const quadro = byId.get(cardPlateId('quadro', rarity));
    const card = byId.get(cardPlateId('card', rarity));
    if (!quadro || !card) throw new Error('chapa faltando');
    // Caixas quadradas, do tamanho do quadro da grade e do card aberto num celular de 390 pontos.
    expect([quadro.width, quadro.height]).toEqual([CARD_BOX.quadro, CARD_BOX.quadro]);
    expect([card.width, card.height]).toEqual([CARD_BOX.card, CARD_BOX.card]);
    // A mesma semente, a mesma gota principal e o mesmo pedaço de água do portfólio: a composição é a mesma, só o tamanho muda.
    expect(card.seed).toBe(quadro.seed);
    expect(card.heroAt).toBe(quadro.heroAt);
    expect(quadro.width / quadro.scale).toBeCloseTo(CARD_WATER);
    expect(card.width / card.scale).toBeCloseTo(CARD_WATER);
    // O ponto e a densidade são os mesmos nos dois tamanhos: o card aberto tem mais pontos, não pontos maiores.
    expect(card.dot).toBe(quadro.dot);
    expect(card.density).toBe(quadro.density);
    expect(card.gestures).toBe(2);
    // A tinta gravada em volta da caixa cobre o balanço do card.
    const { intensity } = rarityMeta(rarity);
    expect(quadro.margin).toBeGreaterThanOrEqual(cardSway(intensity, CARD_BOX.quadro, CARD_BOX.quadro).amplitude + quadro.dot);
    expect(card.margin).toBeGreaterThanOrEqual(cardSway(intensity, CARD_BOX.card, CARD_BOX.card).amplitude + card.dot);
  });

  test('quanto mais rara, mais tinta: mais pontos e pontos um pouco maiores', () => {
    const specs = RARITY_ORDER.map((rarity) => byId.get(cardPlateId('quadro', rarity)));
    for (let i = 1; i < specs.length; i++) {
      expect(specs[i]?.density).toBeGreaterThan(specs[i - 1]?.density ?? Infinity);
      expect(specs[i]?.dot).toBeGreaterThan(specs[i - 1]?.dot ?? Infinity);
    }
    expect(specs[0]?.density).toBeGreaterThanOrEqual(20);
    expect(specs[0]?.dot).toBeGreaterThanOrEqual(1.2);
    expect(specs[specs.length - 1]?.dot).toBeLessThanOrEqual(1.5);
  });

  test('cada raridade tem a sua composição', () => {
    const seeds = RARITY_ORDER.map((rarity) => byId.get(cardPlateId('quadro', rarity))?.seed);
    expect(new Set(seeds).size).toBe(RARITY_ORDER.length);
  });

  test.each(RARITY_ORDER)('%s: a borda do nível tem chapa própria, em anel, do tamanho do círculo, com mais tinta que o quadro', (rarity) => {
    const ring = byId.get(ringPlateId(rarity));
    const quadro = byId.get(cardPlateId('quadro', rarity));
    if (!ring || !quadro) throw new Error('chapa faltando');
    expect(ring.layout).toBe('ring');
    expect([ring.width, ring.height]).toEqual([RING_BOX, RING_BOX]);
    expect(ring.width / ring.scale).toBeCloseTo(RING_WATER);
    // Mais tinta que a primeira borda (o quadro encolhido): mais pontos por área e o ponto no tamanho cheio do card.
    expect(ring.density).toBeGreaterThan(quadro.density);
    expect(ring.dot).toBe(quadro.dot);
    expect(ring.gestures).toBe(1);
    const { intensity } = rarityMeta(rarity);
    expect(ring.margin).toBeGreaterThanOrEqual(cardSway(intensity, RING_BOX, RING_BOX).amplitude + ring.dot);
  });

  test('na borda também: quanto mais rara, mais tinta', () => {
    const specs = RARITY_ORDER.map((rarity) => byId.get(ringPlateId(rarity)));
    for (let i = 1; i < specs.length; i++) expect(specs[i]?.density).toBeGreaterThan(specs[i - 1]?.density ?? Infinity);
  });

  test('o Mítico tem pelo menos uma gota para cada uma das suas cores', () => {
    const spec = byId.get(cardPlateId('quadro', 'mitico'));
    if (!spec) throw new Error('chapa faltando');
    const chain = inkChain({ width: CARD_WATER, height: CARD_WATER, seed: spec.seed, heroAt: spec.heroAt });
    expect((chain?.settled.length ?? 0) + 1).toBeGreaterThanOrEqual(rarityMeta('mitico').colors.length);
  });
});
