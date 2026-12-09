import { MORPH_SPAN, easeInOutCubic, morphStep, planMorph, silhouetteOpacity } from './morph';

// Quatro pontos (x, y, tamanho). O toque é em (0, 0): o ponto 0 é o mais perto, o 3 o mais longe.
const FROM = [10, 0, 1, 100, 50, 0.8, 200, 120, 1.1, 300, 200, 0.9];
const TO = [40, 30, 0.7, 90, 160, 1, 260, 60, 0.8, 150, 20, 1.2];
const PHASES = [0.3, 1.7, 4.1, 5.2];

function plan(from = FROM, to = TO) {
  const ctrl = new Array<number>(8).fill(0);
  const delay = new Array<number>(4).fill(0);
  planMorph(from, to, 4, 0, 0, PHASES, ctrl, delay);
  return { ctrl, delay };
}

function step(progress: number, p: { ctrl: number[]; delay: number[] }, from = FROM, to = TO): number[] {
  const out = new Array<number>(12).fill(0);
  morphStep(progress, from, to, p.ctrl, p.delay, 4, out);
  return out;
}

describe('troca entre duas formas', () => {
  test('no começo os pontos estão na origem e no fim no destino', () => {
    const p = plan();
    step(0, p).forEach((v, i) => expect(v).toBeCloseTo(FROM[i], 6));
    step(1, p).forEach((v, i) => expect(v).toBeCloseTo(TO[i], 6));
  });

  test('o ponto mais perto do toque sai primeiro e o mais longe por último', () => {
    const { delay } = plan();
    expect(delay[0]).toBeCloseTo((10 / Math.hypot(300, 200)) * (1 - MORPH_SPAN), 6);
    expect(delay[3]).toBeCloseTo(1 - MORPH_SPAN, 6);
    expect(delay[0]).toBeLessThan(delay[1]);
    expect(delay[1]).toBeLessThan(delay[2]);
    expect(delay[2]).toBeLessThan(delay[3]);

    const early = step(0.1, plan());
    expect(Math.hypot(early[0] - FROM[0], early[1] - FROM[1])).toBeGreaterThan(0.01);
    expect(early[9]).toBeCloseTo(FROM[9], 6);
    expect(early[10]).toBeCloseTo(FROM[10], 6);
  });

  test('todo ponto chega junto com o fim da troca, nunca depois', () => {
    const p = plan();
    const almost = step(0.999, p);
    for (let i = 0; i < 4; i++) {
      expect(Math.hypot(almost[i * 3] - TO[i * 3], almost[i * 3 + 1] - TO[i * 3 + 1])).toBeLessThan(0.5);
    }
  });

  test('o caminho é curvo, mas o desvio é limitado', () => {
    const p = plan();
    for (let i = 0; i < 4; i++) {
      const ax = FROM[i * 3];
      const ay = FROM[i * 3 + 1];
      const bx = TO[i * 3];
      const by = TO[i * 3 + 1];
      const d = Math.hypot(bx - ax, by - ay);
      // O controle fica a no máximo 2 × amplitude do ponto médio (cada eixo do desvio vai de −2 a 2).
      const off = Math.hypot(p.ctrl[i * 2] - (ax + bx) / 2, p.ctrl[i * 2 + 1] - (ay + by) / 2);
      expect(off).toBeLessThanOrEqual(2 * Math.SQRT2 * (10 + 0.35 * d) + 1e-9);
    }
    // E alguém de fato sai da reta entre a origem e o destino.
    let widest = 0;
    for (let progress = 0.2; progress <= 0.9; progress += 0.05) {
      const now = step(progress, p);
      for (let i = 0; i < 4; i++) {
        const ax = FROM[i * 3];
        const ay = FROM[i * 3 + 1];
        const bx = TO[i * 3];
        const by = TO[i * 3 + 1];
        const cross = Math.abs((bx - ax) * (now[i * 3 + 1] - ay) - (by - ay) * (now[i * 3] - ax)) / Math.hypot(bx - ax, by - ay);
        widest = Math.max(widest, cross);
      }
    }
    expect(widest).toBeGreaterThan(5);
  });

  test('o tamanho do ponto acompanha a troca', () => {
    const p = plan();
    const mid = step(0.5, p);
    for (let i = 0; i < 4; i++) {
      const lo = Math.min(FROM[i * 3 + 2], TO[i * 3 + 2]);
      const hi = Math.max(FROM[i * 3 + 2], TO[i * 3 + 2]);
      expect(mid[i * 3 + 2]).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(mid[i * 3 + 2]).toBeLessThanOrEqual(hi + 1e-9);
    }
  });

  test('tocar no meio de uma troca parte de onde os pontos estão', () => {
    const halfway = step(0.5, plan());
    const back = plan(halfway, FROM);
    step(0, back, halfway, FROM).forEach((v, i) => expect(v).toBeCloseTo(halfway[i], 6));
    step(1, back, halfway, FROM).forEach((v, i) => expect(v).toBeCloseTo(FROM[i], 6));
  });

  test('pontos no mesmo lugar do toque não dividem por zero', () => {
    const same = [5, 5, 1, 5, 5, 1, 5, 5, 1, 5, 5, 1];
    const ctrl = new Array<number>(8).fill(0);
    const delay = new Array<number>(4).fill(0);
    planMorph(same, same, 4, 5, 5, PHASES, ctrl, delay);
    expect(delay.every((d) => d === 0)).toBe(true);
    expect(ctrl.every((c) => Number.isFinite(c))).toBe(true);
  });
});

describe('easeInOutCubic', () => {
  test('0, meio e 1', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 9);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25);
    expect(easeInOutCubic(0.75)).toBeGreaterThan(0.75);
  });
});

describe('silhouetteOpacity', () => {
  test('a silhueta antiga some antes de a nova aparecer por inteiro', () => {
    expect(silhouetteOpacity(0)).toEqual({ previous: 1, current: 0 });
    expect(silhouetteOpacity(1)).toEqual({ previous: 0, current: 1 });
    const mid = silhouetteOpacity(0.5);
    expect(mid.previous).toBeGreaterThan(0);
    expect(mid.previous).toBeLessThan(0.2);
    expect(mid.current).toBeGreaterThan(0);
    expect(mid.current).toBeLessThan(0.2);
  });
});
