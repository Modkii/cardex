import { INK_FRACTION, easeOut, mulberry32 } from './inkDots';

describe('INK_FRACTION', () => {
  test('de cada par tinta/água, dois terços da área são tinta (água a 0,7 do raio da tinta)', () => {
    expect(INK_FRACTION).toBeCloseTo(1 / 1.49);
  });
});

describe('mulberry32', () => {
  test('a mesma semente dá a mesma sequência, sempre em [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 50; i++) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  test('sementes diferentes dão sequências diferentes', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe('easeOut', () => {
  test('0 → 0, 0.5 → 0.875, 1 → 1', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(0.5)).toBeCloseTo(0.875);
    expect(easeOut(1)).toBe(1);
  });
});
