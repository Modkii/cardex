import { RARITY_ORDER, rarityMeta } from '@/domain/rarity';
import type { Rarity } from '@/domain/types';

import { CARD_BOX, cardPlateId, type CardPlateKind } from './cardInk';
import { MIN_POOL } from './liveInk';
import type { InkPlate } from './plate';
import { INK_PLATES } from './plates';

const plates: InkPlate[] = Object.values(INK_PLATES);
const byId: Record<string, InkPlate> = INK_PLATES;

function cardPlate(kind: CardPlateKind, rarity: Rarity): InkPlate {
  const plate = byId[cardPlateId(kind, rarity)];
  if (plate === undefined) throw new Error(`falta a chapa ${cardPlateId(kind, rarity)}`);
  return plate;
}

/**
 * Os pontos de um card que aparecem em volta da foto (o quadrado do meio, com
 * `photo` do lado do card): quantos de cada gota e quantos de cada lado.
 */
function aroundPhoto(plate: InkPlate, photo: number): { perDrop: number[]; sides: number[]; total: number } {
  const lo = (plate.width * (1 - photo)) / 2;
  const hi = plate.width - lo;
  const perDrop: number[] = [];
  const sides = [0, 0, 0, 0];
  let total = 0;
  let i = 0;
  for (const size of plate.groups) {
    let seen = 0;
    for (const end = i + size; i < end; i++) {
      const x = (plate.dots[i * 2] ?? 0) / plate.unit;
      const y = (plate.dots[i * 2 + 1] ?? 0) / plate.unit;
      if (x < 0 || y < 0 || x > plate.width || y > plate.height) continue;
      if (x > lo && x < hi && y > lo && y < hi) continue;
      seen++;
      if (x <= lo) sides[0] = (sides[0] ?? 0) + 1;
      else if (x >= hi) sides[1] = (sides[1] ?? 0) + 1;
      if (y <= lo) sides[2] = (sides[2] ?? 0) + 1;
      else if (y >= hi) sides[3] = (sides[3] ?? 0) + 1;
    }
    perDrop.push(seen);
    total += seen;
  }
  return { perDrop, sides, total };
}

/** Fração das células de 20 × 20 pontos de tela da caixa que têm tinta. */
function coverage(plate: InkPlate): number {
  const cell = 20;
  const cols = Math.ceil(plate.width / cell);
  const rows = Math.ceil(plate.height / cell);
  const inked = new Set<number>();
  for (let i = 0; i < plate.count; i++) {
    const x = (plate.dots[i * 2] ?? 0) / plate.unit;
    const y = (plate.dots[i * 2 + 1] ?? 0) / plate.unit;
    if (x < 0 || y < 0 || x >= plate.width || y >= plate.height) continue;
    inked.add(Math.floor(y / cell) * cols + Math.floor(x / cell));
  }
  return inked.size / (cols * rows);
}

describe('INK_PLATES (gerado por `npm run ink:build`)', () => {
  test('as chapas do app: os fundos do Perfil e da Coleção, a tinta ao vivo da tela Cardex e duas por raridade', () => {
    const cards = RARITY_ORDER.flatMap((rarity) => [cardPlateId('quadro', rarity), cardPlateId('card', rarity)]);
    expect(Object.keys(INK_PLATES).sort()).toEqual(['cardex', 'colecao', 'perfil', ...cards].sort());
    for (const [id, plate] of Object.entries(byId)) expect(plate.id).toBe(id);
  });

  test.each(plates.map((plate) => [plate.id, plate] as const))('%s: pontos inteiros, agrupados por gota, dentro da caixa mais a margem do balanço', (_id, plate) => {
    expect(plate.dots).toHaveLength(plate.count * 2);
    expect(plate.groups.reduce((sum, size) => sum + size, 0)).toBe(plate.count);
    const margin = plate.margin * plate.unit;
    let inside = true;
    let integers = true;
    for (let i = 0; i < plate.count; i++) {
      const x = plate.dots[i * 2] ?? NaN;
      const y = plate.dots[i * 2 + 1] ?? NaN;
      if (!Number.isInteger(x) || !Number.isInteger(y)) integers = false;
      if (x < -margin || y < -margin || x > plate.width * plate.unit + margin || y > plate.height * plate.unit + margin) inside = false;
    }
    expect(integers).toBe(true);
    expect(inside).toBe(true);
  });

  test('os fundos cobrem qualquer celular e a tinta atravessa a tela sem tomar conta dela', () => {
    for (const plate of [INK_PLATES.perfil, INK_PLATES.colecao]) {
      expect(plate.width).toBe(390);
      // Do iPhone SE ao Pro Max, a chapa escalada pela largura é mais alta que a tela.
      expect(plate.height / plate.width).toBeGreaterThan(932 / 430);
      expect(plate.count).toBeGreaterThan(8000);
      expect(plate.count).toBeLessThan(40000);
      expect(coverage(plate)).toBeGreaterThan(0.15);
      expect(coverage(plate)).toBeLessThan(0.6);
    }
  });

  test('as duas telas não têm a mesma tinta', () => {
    expect(INK_PLATES.perfil.dots.slice(0, 200)).not.toEqual(INK_PLATES.colecao.dots.slice(0, 200));
  });

  test('a tela Cardex começa com a corrente de gotas aberta e a gota principal por abrir, no alto da tela', () => {
    const cardex: InkPlate = INK_PLATES.cardex;
    const live = cardex.live;
    if (live === undefined) throw new Error('a chapa da tela Cardex é ao vivo');
    expect(cardex.width).toBe(390);
    expect(cardex.groups[cardex.groups.length - 1]).toBe(0);
    expect(cardex.groups.length).toBeGreaterThanOrEqual(8);
    expect(live.hero.y).toBeLessThan(cardex.height * 0.3);
    expect(live.hero.scale).toBe(1.3);
    expect(live.density).toBe(36);
    // A tinta já aberta se espalha pela tela inteira, e cabe na água da simulação junto com as gotas novas.
    expect(coverage(cardex)).toBeGreaterThan(0.15);
    expect(cardex.count).toBeLessThan(MIN_POOL * 2);
  });

  test.each(RARITY_ORDER)('%s: a tinta dá a volta na foto, no quadro da grade e no card aberto', (rarity) => {
    const quadro = cardPlate('quadro', rarity);
    const card = cardPlate('card', rarity);
    expect([quadro.width, quadro.height]).toEqual([CARD_BOX.quadro, CARD_BOX.quadro]);
    expect([card.width, card.height]).toEqual([CARD_BOX.card, CARD_BOX.card]);
    // A foto cobre 56% do quadro e 60% do card aberto; a tinta que conta é a que sobra em volta.
    const small = aroundPhoto(quadro, 0.56);
    const large = aroundPhoto(card, 0.6);
    expect(small.total).toBeGreaterThan(500);
    for (const side of [...small.sides, ...large.sides]) expect(side).toBeGreaterThan(100);
    // O card aberto é a mesma tinta com mais pontos, não a do quadro esticada.
    expect(large.total).toBeGreaterThan(small.total * 3);
    expect(card.dot).toBe(quadro.dot);
  });

  test('a raridade mais alta tem bem mais tinta que a mais baixa', () => {
    expect(cardPlate('quadro', 'mitico').count).toBeGreaterThan(cardPlate('quadro', 'comum').count * 1.5);
    expect(cardPlate('card', 'mitico').count).toBeGreaterThan(cardPlate('card', 'comum').count * 1.5);
  });

  test('no Mítico as quatro cores aparecem em volta da foto, uma por gota', () => {
    const colors = rarityMeta('mitico').colors.length;
    for (const [plate, photo] of [[cardPlate('quadro', 'mitico'), 0.56], [cardPlate('card', 'mitico'), 0.6]] as const) {
      const { perDrop, total } = aroundPhoto(plate, photo);
      const perColor = Array.from({ length: colors }, () => 0);
      perDrop.forEach((seen, drop) => {
        perColor[drop % colors] = (perColor[drop % colors] ?? 0) + seen;
      });
      for (const seen of perColor) expect(seen / total).toBeGreaterThan(0.05);
    }
  });
});
