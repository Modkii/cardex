import { INK_FRACTION } from '../../src/ink/inkDots';

import { BAND_WIDTH, DROP_SECONDS, Marbling, SETTLE_TAU, dropRadius, flowVelocity, ringCdf } from './marbling';

/** Uma gota só, sem fluxo: a forma que o portfólio mede "com velocidade zero". */
function stillDrop(seed = 3, density = 8, scale = 0.6) {
  const sim = new Marbling({ density, seed, speed: 0 });
  sim.sequence(0, 0, scale);
  sim.run(DROP_SECONDS + 0.2);
  return sim;
}

function distances(sim: Marbling, cx = 0, cy = 0): number[] {
  const out: number[] = [];
  for (let i = 0; i < sim.count; i++) out.push(Math.hypot((sim.x[i] ?? 0) - cx, (sim.y[i] ?? 0) - cy));
  return out;
}

describe('ringCdf', () => {
  test('o centro é água: a tinta só começa depois da fração de água da área', () => {
    const table = ringCdf();
    const water = Math.sqrt(1 - INK_FRACTION);
    const at = (x: number) => table[Math.round(x * (table.length - 1))] ?? NaN;
    expect(at(0)).toBe(0);
    expect(at(water * 0.98)).toBe(0);
    expect(at(1)).toBeCloseTo(1, 10);
    for (let i = 1; i < table.length; i++) expect(table[i] ?? 0).toBeGreaterThanOrEqual(table[i - 1] ?? 0);
  });
});

describe('dropRadius', () => {
  test('o raio total cobre a tinta e a água: faixa de 140 px dividida pela raiz da fração de tinta', () => {
    expect(dropRadius(1)).toBeCloseTo(BAND_WIDTH / Math.sqrt(INK_FRACTION));
    expect(dropRadius(1.3)).toBeCloseTo(dropRadius(1) * 1.3);
  });
});

describe('flowVelocity', () => {
  const v = { x: 0, y: 0 };
  const at = (x: number, y: number, amount = 1) => {
    flowVelocity(x, y, 0.3, amount, v);
    return { x: v.x, y: v.y };
  };

  test('sem fluxo a água não se move; com fluxo, a velocidade é proporcional a ele', () => {
    expect(at(123.4, 567.8, 0)).toEqual({ x: 0, y: 0 });
    const full = at(123.4, 567.8, 1);
    const half = at(123.4, 567.8, 0.5);
    expect(Math.hypot(full.x, full.y)).toBeGreaterThan(0.5);
    expect(half.x).toBeCloseTo(full.x / 2, 8);
    expect(half.y).toBeCloseTo(full.y / 2, 8);
  });

  test('a velocidade é da ordem dos 18 px/s do portfólio', () => {
    let max = 0;
    let sum = 0;
    const samples = 2000;
    for (let i = 0; i < samples; i++) {
      const p = at(i * 37.13 + 0.7, i * 19.71 + 1.3);
      const speed = Math.hypot(p.x, p.y);
      max = Math.max(max, speed);
      sum += speed;
    }
    expect(sum / samples).toBeGreaterThan(5);
    expect(sum / samples).toBeLessThan(40);
    expect(max).toBeLessThan(400);
  });

  test('não tem divergência: a água não se acumula nem some, então a tinta só estica', () => {
    const h = 0.5;
    let smooth = 0;
    const samples = 400;
    for (let i = 0; i < samples; i++) {
      const x = i * 41.37 + 3.1;
      const y = i * 23.89 + 7.7;
      const dvxdx = (at(x + h, y).x - at(x - h, y).x) / (2 * h);
      const dvydy = (at(x, y + h).y - at(x, y - h).y) / (2 * h);
      const dvxdy = (at(x, y + h).x - at(x, y - h).x) / (2 * h);
      const dvydx = (at(x + h, y).y - at(x - h, y).y) / (2 * h);
      const shear = Math.abs(dvxdx) + Math.abs(dvydy) + Math.abs(dvxdy) + Math.abs(dvydx);
      if (Math.abs(dvxdx + dvydy) < 0.02 * shear + 1e-6) smooth++;
    }
    // Fora das faces do simplex (onde o ruído original dá um degrau), a divergência some.
    expect(smooth / samples).toBeGreaterThan(0.95);
  });
});

describe('Marbling, sem fluxo', () => {
  test('a mesma semente dá as mesmas partículas; outra semente, outras', () => {
    const a = stillDrop(3);
    const b = stillDrop(3);
    const c = stillDrop(4);
    expect(a.count).toBe(b.count);
    expect(Array.from(a.x.subarray(0, a.count))).toEqual(Array.from(b.x.subarray(0, b.count)));
    expect(Array.from(a.x.subarray(0, 50))).not.toEqual(Array.from(c.x.subarray(0, 50)));
  });

  test('uma gota deposita a tinta de um anel, mais o halo e alguns respingos', () => {
    const density = 8;
    const scale = 0.6;
    const sim = stillDrop(3, density, scale);
    const band = BAND_WIDTH * scale;
    const ring = Math.round(Math.PI * band * band * (density / 100) * (6 / 7));
    const halo = Math.round(ring * 0.08);
    // 3 a 6 respingos de 2 a ~30 pontos cada.
    expect(sim.count).toBeGreaterThanOrEqual(ring + halo + 6);
    expect(sim.count).toBeLessThanOrEqual(ring + halo + 6 * 30);
  });

  test('o centro abre limpo, a faixa tem a densidade pedida no miolo e nada do anel passa do raio total', () => {
    const density = 8;
    const scale = 0.6;
    const sim = stillDrop(3, density, scale);
    const total = dropRadius(scale);
    const d = distances(sim);
    const water = Math.sqrt(1 - INK_FRACTION) * total;
    expect(d.filter((r) => r < water * 0.9)).toHaveLength(0);

    // Miolo da faixa: metade do caminho, em área, entre a água e a borda.
    const mid = Math.sqrt((1 - INK_FRACTION / 2)) * total;
    const inner = mid - 4;
    const outer = mid + 4;
    const inBand = d.filter((r) => r >= inner && r < outer).length;
    const area = Math.PI * (outer * outer - inner * inner);
    expect(inBand / area).toBeGreaterThan((density / 100) * 0.85);
    expect(inBand / area).toBeLessThan((density / 100) * 1.15);

    // Depois do raio total só o halo (até 15% além) e os respingos.
    const ring = Math.round(Math.PI * (BAND_WIDTH * scale) ** 2 * (density / 100) * (6 / 7));
    expect(d.filter((r) => r <= total * 1.001).length).toBeGreaterThanOrEqual(ring - 1);
    expect(d.filter((r) => r > total * 1.16).length).toBeLessThanOrEqual(6 * 30);
  });

  test('uma gota nova empurra a tinta que já estava: quem estava a d do centro vai para raiz(d² + R²)', () => {
    const sim = stillDrop(5);
    const before = sim.count;
    const startX = Array.from(sim.x.subarray(0, before));
    const startY = Array.from(sim.y.subarray(0, before));
    const cx = 60;
    const cy = -25;
    sim.sequence(cx, cy, 0.5);
    sim.run(DROP_SECONDS + 0.2);
    const R = dropRadius(0.5);
    for (let i = 0; i < before; i += 7) {
      const d = Math.hypot((startX[i] ?? 0) - cx, (startY[i] ?? 0) - cy);
      const now = Math.hypot((sim.x[i] ?? 0) - cx, (sim.y[i] ?? 0) - cy);
      expect(now).toBeCloseTo(Math.sqrt(d * d + R * R), 4);
      // Só para fora, na mesma direção.
      const dirBefore = Math.atan2((startY[i] ?? 0) - cy, (startX[i] ?? 0) - cx);
      const dirNow = Math.atan2((sim.y[i] ?? 0) - cy, (sim.x[i] ?? 0) - cx);
      expect(Math.cos(dirNow - dirBefore)).toBeCloseTo(1, 6);
    }
  });

  test('cada ponto guarda de qual gota veio, na ordem em que as gotas foram pedidas', () => {
    const sim = new Marbling({ density: 8, seed: 3, speed: 0 });
    sim.sequence(0, 0, 0.6);
    sim.sequence(400, 0, 0.4, 0.5);
    sim.run(DROP_SECONDS + 1);
    const counts = [0, 0];
    let near = 0;
    for (let i = 0; i < sim.count; i++) {
      const group = sim.group[i] ?? -1;
      expect(group === 0 || group === 1).toBe(true);
      counts[group] = (counts[group] ?? 0) + 1;
      // A tinta de cada gota (anel, halo e respingos) fica em volta do centro dela.
      const cx = group === 0 ? 0 : 400;
      if (Math.hypot((sim.x[i] ?? 0) - cx, sim.y[i] ?? 0) < dropRadius(group === 0 ? 0.6 : 0.4) * 2.6) near++;
    }
    const ring = (scale: number) => Math.round(Math.PI * (BAND_WIDTH * scale) ** 2 * 0.08 * (6 / 7));
    expect(counts[0]).toBeGreaterThanOrEqual(ring(0.6));
    expect(counts[1]).toBeGreaterThanOrEqual(ring(0.4));
    expect(counts[1]).toBeLessThan(counts[0] ?? 0);
    expect(near).toBe(sim.count);
  });

  test('a gota só começa a abrir depois do atraso dela', () => {
    const sim = new Marbling({ density: 8, seed: 1, speed: 0 });
    sim.sequence(0, 0, 0.5, 1);
    sim.run(0.9);
    expect(sim.count).toBe(0);
    sim.run(0.3);
    expect(sim.count).toBeGreaterThan(0);
  });
});

describe('Marbling, com o fluxo do portfólio', () => {
  function moved(sim: Marbling, dt = 1 / 30): number {
    const x = Array.from(sim.x.subarray(0, sim.count));
    const y = Array.from(sim.y.subarray(0, sim.count));
    sim.step(dt);
    let max = 0;
    for (let i = 0; i < x.length; i++) max = Math.max(max, Math.hypot((sim.x[i] ?? 0) - (x[i] ?? 0), (sim.y[i] ?? 0) - (y[i] ?? 0)));
    return max;
  }

  test('o fluxo marmoriza logo depois da gota, assenta em segundos e só volta com um gesto novo', () => {
    const sim = new Marbling({ density: 3, seed: 9 });
    sim.sequence(400, 300, 0.5);
    sim.run(DROP_SECONDS + 0.2);
    expect(sim.flow).toBeGreaterThan(0.7);
    expect(moved(sim)).toBeGreaterThan(0.05);

    sim.run(SETTLE_TAU * 6);
    expect(sim.flow).toBeLessThan(0.01);
    expect(moved(sim)).toBeLessThan(0.02);

    sim.wake();
    expect(sim.flow).toBeCloseTo(1, 1);
    expect(moved(sim)).toBeGreaterThan(0.05);
    for (let i = 0; i < sim.count; i++) {
      expect(Number.isFinite(sim.x[i])).toBe(true);
      expect(Number.isFinite(sim.y[i])).toBe(true);
    }
  });

  test('o fluxo deforma o anel: depois de marmorizar, ele não é mais um círculo', () => {
    const still = new Marbling({ density: 3, seed: 9, speed: 0 });
    const flowing = new Marbling({ density: 3, seed: 9 });
    for (const sim of [still, flowing]) {
      sim.sequence(400, 300, 0.5);
      sim.run(12);
    }
    expect(flowing.count).toBe(still.count);
    const spread = (sim: Marbling) => {
      const d = distances(sim, 400, 300).slice(0, 400);
      return Math.max(...d) - Math.min(...d);
    };
    expect(spread(flowing)).toBeGreaterThan(spread(still) * 1.3);
  });
});
