import {
  DROP_GAP,
  DROP_SECONDS,
  EXPAND_SECONDS,
  easeOut,
  inkDuration,
  inkParams,
  inkSpeed,
  inkState,
  ringCount,
  waterDrops,
} from './inkDots';

describe('ringCount', () => {
  test('0.15 → 4 anéis, 1 → 10 anéis', () => {
    expect(ringCount(0.15)).toBe(4);
    expect(ringCount(1)).toBe(10);
  });
});

describe('inkParams', () => {
  test('o formato suminagashi lê mesmo com pouca intensidade: densidade mínima alta', () => {
    expect(inkParams(0.15).density).toBeGreaterThanOrEqual(0.7);
    expect(inkParams(1).density).toBe(1);
  });

  test('mais intensidade → pontos maiores, mais gotas, mais balanço, mais rápido', () => {
    const low = inkParams(0.15);
    const high = inkParams(1);
    expect(high.dotRadius).toBeGreaterThan(low.dotRadius);
    expect(high.dropCount).toBeGreaterThan(low.dropCount);
    expect(high.sway).toBeGreaterThan(low.sway);
    expect(high.speed).toBeGreaterThan(low.speed);
    expect(high.rings).toBeGreaterThan(low.rings);
  });

  test('gotas d\'água: 0.15 → 2, 1 → 4', () => {
    expect(inkParams(0.15).dropCount).toBe(2);
    expect(inkParams(1).dropCount).toBe(4);
  });

  test('espaçamento dos pontos é positivo e a velocidade segue inkSpeed', () => {
    const p = inkParams(0.5);
    expect(p.cell).toBeGreaterThan(0);
    expect(p.speed).toBeCloseTo(inkSpeed(0.5));
  });
});

describe('waterDrops', () => {
  test('mesmo seed → mesmas gotas', () => {
    expect(waterDrops({ intensity: 0.7, seed: 42 })).toEqual(waterDrops({ intensity: 0.7, seed: 42 }));
  });

  test('seeds diferentes → gotas diferentes', () => {
    expect(waterDrops({ intensity: 0.7, seed: 1 })).not.toEqual(waterDrops({ intensity: 0.7, seed: 2 }));
  });

  test('quantidade segue inkParams', () => {
    expect(waterDrops({ intensity: 0.15, seed: 3 })).toHaveLength(2);
    expect(waterDrops({ intensity: 1, seed: 3 })).toHaveLength(4);
  });

  test('gotas caem dentro do anel 0.35–0.85 do raio, com raio entre 0.1 e 0.3', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const d of waterDrops({ intensity: 1, seed })) {
        const dist = Math.hypot(d.x, d.y);
        expect(dist).toBeGreaterThanOrEqual(0.35);
        expect(dist).toBeLessThanOrEqual(0.85);
        expect(d.r).toBeGreaterThanOrEqual(0.1);
        expect(d.r).toBeLessThanOrEqual(0.3);
      }
    }
  });
});

describe('inkState (linha do tempo no relógio escalado)', () => {
  const drops = waterDrops({ intensity: 1, seed: 9 });

  test('t = 0 → gota de tinta fechada e nenhuma gota d\'água', () => {
    const s = inkState(0, drops);
    expect(s.spread).toBe(0);
    expect(s.dropRadii).toEqual([0, 0, 0, 0]);
  });

  test('fim da expansão → tinta toda aberta, água ainda não caiu', () => {
    const s = inkState(EXPAND_SECONDS, drops);
    expect(s.spread).toBe(1);
    expect(s.dropRadii).toEqual([0, 0, 0, 0]);
  });

  test('as gotas d\'água caem uma depois da outra', () => {
    const s = inkState(EXPAND_SECONDS + DROP_SECONDS / 2, drops);
    expect(s.dropRadii[0]).toBeGreaterThan(0);
    expect(s.dropRadii[0]).toBeLessThan(drops[0].r);
    expect(s.dropRadii[1]).toBe(0);
    const later = inkState(EXPAND_SECONDS + DROP_GAP + DROP_SECONDS / 2, drops);
    expect(later.dropRadii[1]).toBeGreaterThan(0);
  });

  test('depois de inkDuration tudo está no estado final', () => {
    const s = inkState(inkDuration(drops.length) + 5, drops);
    expect(s.spread).toBe(1);
    expect(s.dropRadii).toEqual(drops.map((d) => d.r));
  });

  test('estado final também vale para t infinito (animated=false)', () => {
    const s = inkState(Number.POSITIVE_INFINITY, drops);
    expect(s.spread).toBe(1);
    expect(s.dropRadii).toEqual(drops.map((d) => d.r));
  });
});

describe('inkSpeed / easeOut', () => {
  test('inkSpeed(0.5) → 0.6', () => {
    expect(inkSpeed(0.5)).toBeCloseTo(0.6);
  });
  test('easeOut: 0 → 0, 0.5 → 0.875, 1 → 1', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(0.5)).toBeCloseTo(0.875);
    expect(easeOut(1)).toBe(1);
  });
});
