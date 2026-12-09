import { scrollVelocity, tapDropScale } from './liveGestures';

describe('scrollVelocity', () => {
  test('pontos por segundo entre duas leituras, com o sinal da direção', () => {
    expect(scrollVelocity({ offset: 100, at: 1000 }, { offset: 228, at: 1064 })).toBeCloseTo(2000, 6);
    expect(scrollVelocity({ offset: 228, at: 1064 }, { offset: 100, at: 1128 })).toBeCloseTo(-2000, 6);
    expect(scrollVelocity({ offset: 50, at: 0 }, { offset: 50, at: 64 })).toBe(0);
  });

  test('sem leitura anterior, no mesmo instante, fora de ordem ou muito espaçadas, não dá para saber', () => {
    expect(scrollVelocity(null, { offset: 10, at: 5 })).toBeNull();
    expect(scrollVelocity({ offset: 0, at: 64 }, { offset: 10, at: 64 })).toBeNull();
    expect(scrollVelocity({ offset: 0, at: 64 }, { offset: 10, at: 32 })).toBeNull();
    expect(scrollVelocity({ offset: 0, at: 0 }, { offset: 900, at: 2000 })).toBeNull();
    expect(scrollVelocity({ offset: 0, at: 0 }, { offset: Number.NaN, at: 64 })).toBeNull();
  });
});

describe('tapDropScale', () => {
  test('de 0,7 a 1,3, como os toques do portfólio', () => {
    expect(tapDropScale(0)).toBeCloseTo(0.7, 10);
    expect(tapDropScale(0.5)).toBeCloseTo(1, 10);
    expect(tapDropScale(1)).toBeCloseTo(1.3, 10);
    expect(tapDropScale(7)).toBeCloseTo(1.3, 10);
    expect(tapDropScale(Number.NaN)).toBeCloseTo(1, 10);
  });
});
