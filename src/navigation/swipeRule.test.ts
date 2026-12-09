import { FLOW, SWIPE, TAB_NAMES, TAB_PATHS, dragLook, dragOffset, dragPosition, swipeTarget, tabIndex } from './swipeRule';

describe('deslizar entre as abas', () => {
  test('as abas, na ordem da barra', () => {
    expect(TAB_PATHS).toEqual(['/', '/catalog', '/profile']);
    expect(TAB_NAMES).toEqual(['index', 'catalog', 'profile']);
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

describe('a página acompanhando o dedo', () => {
  const W = 390;

  test('com uma aba para onde ir, a página segue o dedo um pouco mais devagar que ele', () => {
    expect(dragOffset(-100, 0, 3, W)).toBeCloseTo(-100 * FLOW.follow, 10);
    expect(dragOffset(100, 1, 3, W)).toBeCloseTo(100 * FLOW.follow, 10);
    expect(dragOffset(0, 1, 3, W)).toBe(0);
  });

  test('na ponta, sem aba vizinha, ela cede cada vez menos e nunca passa do limite', () => {
    const small = dragOffset(40, 0, 3, W);
    const large = dragOffset(400, 0, 3, W);
    const huge = dragOffset(4000, 0, 3, W);
    expect(small).toBeGreaterThan(0);
    expect(small).toBeLessThan(40 * FLOW.follow);
    expect(large).toBeGreaterThan(small);
    expect(huge).toBeLessThanOrEqual(W * FLOW.edge);
    expect(huge).toBeGreaterThan(W * FLOW.edge * 0.99);
    expect(dragOffset(-4000, 2, 3, W)).toBeCloseTo(-huge, 10);
  });

  test('números que não são números ou tela sem largura deixam a página no lugar', () => {
    expect(dragOffset(Number.NaN, 1, 3, W)).toBe(0);
    expect(dragOffset(50, 1, 3, 0)).toBe(0);
  });

  test('quanto mais longe, mais ela some e encolhe, até a metade da tela', () => {
    expect(dragLook(0, W)).toEqual({ opacity: 1, scale: 1 });
    const half = dragLook(-W / 4, W);
    expect(half.opacity).toBeCloseTo(1 - 0.35 / 2, 10);
    expect(half.scale).toBeCloseTo(1 - 0.035 / 2, 10);
    expect(dragLook(W, W)).toEqual(dragLook(-W / 2, W));
    expect(dragLook(Number.NaN, W)).toEqual({ opacity: 1, scale: 1 });
  });

  test('a pílula da barra vai da aba atual até a vizinha conforme o dedo anda uma tela, sem passar dela', () => {
    expect(dragPosition(0, 1, 3, W)).toBe(1);
    expect(dragPosition(-W / 2, 1, 3, W)).toBeCloseTo(1.5, 10);
    expect(dragPosition(W / 4, 1, 3, W)).toBeCloseTo(0.75, 10);
    expect(dragPosition(-3 * W, 1, 3, W)).toBe(2);
    expect(dragPosition(W, 0, 3, W)).toBe(0);
    expect(dragPosition(-W, 2, 3, W)).toBe(2);
    expect(dragPosition(Number.NaN, 1, 3, W)).toBe(1);
  });

  test('a troca sai rápida e pousa devagar, sem ser longa', () => {
    expect(FLOW.duration).toBeGreaterThanOrEqual(300);
    expect(FLOW.duration).toBeLessThanOrEqual(500);
    expect(FLOW.easing[1]).toBeGreaterThan(FLOW.easing[0]);
    expect(FLOW.scale).toBeLessThan(1);
  });
});

