import { RARITY_ORDER } from '../domain/rarity';

import { CARD_BOX, cardPlateId, cardPlateKind, cardSway, inkOrientation, inkPhase, inkSpeed } from './cardInk';

describe('cardPlateId', () => {
  test('o nome da chapa junta o tamanho e a raridade, e serve de nome de variável no index gerado', () => {
    expect(cardPlateId('quadro', 'comum')).toBe('quadroComum');
    expect(cardPlateId('card', 'mitico')).toBe('cardMitico');
    for (const rarity of RARITY_ORDER) {
      expect(cardPlateId('quadro', rarity)).toMatch(/^[a-z][A-Za-z]+$/);
      expect(cardPlateId('card', rarity)).toMatch(/^[a-z][A-Za-z]+$/);
    }
  });
});

describe('cardPlateKind', () => {
  test('o quadro da grade usa a chapa pequena, em qualquer celular', () => {
    expect(CARD_BOX.quadro).toBe(173);
    expect(cardPlateKind(173)).toBe('quadro');
    // iPhone SE (quadro de 150 pontos) e Pro Max (193).
    expect(cardPlateKind(150)).toBe('quadro');
    expect(cardPlateKind(193)).toBe('quadro');
  });

  test('o card aberto usa a chapa grande, que tem mais pontos em vez de pontos maiores', () => {
    expect(CARD_BOX.card).toBe(358);
    expect(cardPlateKind(358)).toBe('card');
    expect(cardPlateKind(398)).toBe('card');
    expect(cardPlateKind(288)).toBe('card');
  });

  test('entre os dois tamanhos, vale a chapa que estica ou encolhe menos', () => {
    // O meio (geométrico) entre 173 e 358 fica perto de 249.
    expect(cardPlateKind(248)).toBe('quadro');
    expect(cardPlateKind(250)).toBe('card');
  });
});

describe('cardSway', () => {
  test('a tinta do card balança uma fração da meia diagonal dele, maior nas raridades altas', () => {
    const comum = cardSway(0.15, 173, 173);
    const mitico = cardSway(1, 173, 173);
    const half = Math.hypot(173, 173) / 2;
    expect(comum.amplitude).toBeCloseTo(0.018 * half);
    expect(mitico.amplitude).toBeCloseTo(0.035 * half);
    // No card aberto o balanço cresce junto com o card.
    expect(cardSway(1, 358, 358).amplitude).toBeCloseTo(0.035 * (Math.hypot(358, 358) / 2));
  });

  test('no quadro da grade o ruído do balanço varia a cada 120 pontos de tela, como sempre foi', () => {
    expect(cardSway(0.5, 173, 173).scale).toBeCloseTo(1 / 120, 3);
    expect(cardSway(0.5, 150, 150).scale).toBe(1 / 120);
  });

  test('no card aberto o balanço é o do quadro ampliado: o ruído cresce junto, e os pontos não esticam mais', () => {
    const quadro = cardSway(1, 173, 173);
    const card = cardSway(1, 358, 358);
    expect(card.scale).toBeCloseTo(1 / (Math.hypot(358, 358) / 2));
    // O quanto o balanço deforma a tinta (amplitude × frequência do ruído) é o mesmo nos dois tamanhos.
    expect(card.amplitude * card.scale).toBeCloseTo(quadro.amplitude * quadro.scale);
  });
});

describe('inkSpeed', () => {
  test('quanto mais rara, mais viva a tinta: de 0,2 a 1', () => {
    expect(inkSpeed(0)).toBeCloseTo(0.2);
    expect(inkSpeed(0.5)).toBeCloseTo(0.6);
    expect(inkSpeed(1)).toBeCloseTo(1);
  });
});

describe('inkOrientation', () => {
  test('cada card vira a chapa da raridade de um jeito: quatro giros de 90° e o espelho de cada um', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 8; seed++) {
      const { quarters, mirrored } = inkOrientation(seed, true);
      expect([0, 1, 2, 3]).toContain(quarters);
      seen.add(`${quarters}/${mirrored}`);
    }
    expect(seen.size).toBe(8);
  });

  test('o mesmo card fica sempre virado do mesmo jeito', () => {
    expect(inkOrientation(73412, true)).toEqual(inkOrientation(73412, true));
  });

  test('numa caixa que não é quadrada, só meia volta e espelho: um giro de 90° deixaria tinta de fora', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 8; seed++) {
      const { quarters, mirrored } = inkOrientation(seed, false);
      expect([0, 2]).toContain(quarters);
      seen.add(`${quarters}/${mirrored}`);
    }
    expect(seen.size).toBe(4);
  });
});

describe('inkPhase', () => {
  test('cada card começa o balanço num momento seu, sempre o mesmo', () => {
    expect(inkPhase(41)).toBe(inkPhase(41));
    expect(inkPhase(41)).not.toBe(inkPhase(42));
    for (const seed of [0, 1, 999, 99999]) {
      expect(Number.isFinite(inkPhase(seed))).toBe(true);
      expect(inkPhase(seed)).toBeGreaterThanOrEqual(0);
    }
  });
});
