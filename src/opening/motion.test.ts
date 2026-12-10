import { morphStep, planMorph } from '@/scene/morph';

import { planDissolve, scatterDots } from './motion';

describe('scatterDots', () => {
  test('espalha pela caixa, com tamanho quase zero', () => {
    const out = new Float32Array(300 * 3);
    scatterDots(300, 390, 800, 1, out);
    for (let i = 0; i < 300; i++) {
      expect(out[i * 3]).toBeGreaterThanOrEqual(0);
      expect(out[i * 3]).toBeLessThanOrEqual(390);
      expect(out[i * 3 + 1]).toBeGreaterThanOrEqual(0);
      expect(out[i * 3 + 1]).toBeLessThanOrEqual(800);
      expect(out[i * 3 + 2]).toBeCloseTo(0.05, 6);
    }
  });

  test('a mesma semente dá o mesmo espalhado; outra semente, outro', () => {
    const a = new Float32Array(30);
    const b = new Float32Array(30);
    const c = new Float32Array(30);
    scatterDots(10, 390, 800, 1, a);
    scatterDots(10, 390, 800, 1, b);
    scatterDots(10, 390, 800, 2, c);
    expect(b).toEqual(a);
    expect(c).not.toEqual(a);
  });
});

describe('planDissolve', () => {
  const square = Float32Array.from([90, 90, 1, 110, 90, 1, 110, 110, 1, 90, 110, 1]);

  test('empurra cada ponto para fora do centro e zera o tamanho', () => {
    const out = new Float32Array(12);
    planDissolve(square, 4, 40, out);
    for (let i = 0; i < 4; i++) {
      const dx = out[i * 3] - square[i * 3];
      const dy = out[i * 3 + 1] - square[i * 3 + 1];
      expect(Math.hypot(dx, dy)).toBeCloseTo(40, 4);
      const before = Math.hypot(square[i * 3] - 100, square[i * 3 + 1] - 100);
      expect(Math.hypot(out[i * 3] - 100, out[i * 3 + 1] - 100)).toBeGreaterThan(before);
      expect(out[i * 3 + 2]).toBe(0);
    }
  });

  test('um ponto no centro exato também sai, sem virar NaN', () => {
    const out = new Float32Array(6);
    planDissolve(Float32Array.from([100, 100, 1, 100, 100, 1]), 2, 40, out);
    expect(Array.from(out).every(Number.isFinite)).toBe(true);
    expect(Math.hypot(out[0] - 100, out[1] - 100)).toBeCloseTo(40, 4);
  });

  test('com a troca da cena, no fim todos os pontos estão no alvo', () => {
    const target = new Float32Array(12);
    planDissolve(square, 4, 40, target);
    const ctrl = new Float32Array(8);
    const delay = new Float32Array(4);
    const live = new Float32Array(12);
    planMorph(square, target, 4, 100, 100, [0.1, 0.2, 0.3, 0.4], ctrl, delay);
    morphStep(1, square, target, ctrl, delay, 4, live);
    expect(Array.from(live)).toEqual(Array.from(target));
  });
});
