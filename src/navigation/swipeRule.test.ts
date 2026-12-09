import { SWIPE, TAB_PATHS, swipeTarget, tabIndex } from './swipeRule';

describe('deslizar entre as abas', () => {
  test('as abas, na ordem da barra', () => {
    expect(TAB_PATHS).toEqual(['/', '/catalog', '/profile']);
    expect(tabIndex('/')).toBe(0);
    expect(tabIndex('/catalog')).toBe(1);
    expect(tabIndex('/profile')).toBe(2);
    expect(tabIndex('/brand/porsche')).toBe(-1);
  });

  test('o dedo indo para a esquerda abre a aba seguinte; para a direita, a anterior', () => {
    expect(swipeTarget(0, 3, -SWIPE.distance, 0)).toBe(1);
    expect(swipeTarget(1, 3, -SWIPE.distance - 40, 0)).toBe(2);
    expect(swipeTarget(1, 3, SWIPE.distance, 0)).toBe(0);
    expect(swipeTarget(2, 3, SWIPE.distance + 40, 0)).toBe(1);
  });

  test('um arrasto curto e lento não troca de aba', () => {
    expect(swipeTarget(1, 3, -(SWIPE.distance - 1), 0)).toBe(1);
    expect(swipeTarget(1, 3, SWIPE.distance - 1, SWIPE.velocity - 1)).toBe(1);
  });

  test('um peteleco rápido troca mesmo com pouco caminho', () => {
    expect(swipeTarget(1, 3, -SWIPE.activate, -SWIPE.velocity)).toBe(2);
    expect(swipeTarget(1, 3, SWIPE.activate, SWIPE.velocity)).toBe(0);
  });

  test('um peteleco que volta contra o arrasto não troca', () => {
    expect(swipeTarget(1, 3, -SWIPE.activate, SWIPE.velocity)).toBe(1);
    expect(swipeTarget(1, 3, SWIPE.activate, -SWIPE.velocity)).toBe(1);
  });

  test('não passa da primeira nem da última aba', () => {
    expect(swipeTarget(0, 3, SWIPE.distance * 2, SWIPE.velocity)).toBe(0);
    expect(swipeTarget(2, 3, -SWIPE.distance * 2, -SWIPE.velocity)).toBe(2);
  });

  test('fora das abas, ou com números que não são números, fica onde está', () => {
    expect(swipeTarget(-1, 3, -SWIPE.distance * 2, 0)).toBe(-1);
    expect(swipeTarget(1, 3, Number.NaN, 0)).toBe(1);
    expect(swipeTarget(1, 3, -SWIPE.distance, Number.NaN)).toBe(2);
  });
});
