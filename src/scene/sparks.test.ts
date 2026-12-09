import { MORPH_SECONDS, planMorph } from './morph';
import { DOT_COUNT } from './sceneConfig';
import { SPARK_COUNT, SPARK_DISTANCE, SPARK_STRIDE, planSparks, sparkStep } from './sparks';

// Um "carro" de 400 pontos numa elipse em volta de (200, 150), e o mesmo carro um pouco deslocado como destino.
const COUNT = 400;
const FROM: number[] = [];
const TO: number[] = [];
for (let i = 0; i < COUNT; i++) {
  const a = (i / COUNT) * Math.PI * 2;
  FROM.push(200 + 150 * Math.cos(a), 150 + 70 * Math.sin(a), 0.8 + 0.3 * ((i * 7) % 10) / 10);
  TO.push(190 + 140 * Math.cos(a), 155 + 60 * Math.sin(a), 1);
}
const CENTER = { x: 200, y: 150 };
const PHASES = [0.3, 1.7, 4.1, 5.2];

function plan(phases = PHASES) {
  const ctrl = new Float32Array(COUNT * 2);
  const delay = new Float32Array(COUNT);
  planMorph(FROM, TO, COUNT, 60, 140, phases, ctrl, delay);
  const sparks = new Float32Array(SPARK_COUNT * SPARK_STRIDE);
  planSparks(FROM, delay, COUNT, phases, sparks);
  return { delay, sparks };
}

function at(elapsed: number, sparks: Float32Array): Float32Array {
  const out = new Float32Array(SPARK_COUNT * 3);
  sparkStep(elapsed, sparks, out);
  return out;
}

/** O ponto do carro de onde o ponto solto k saiu: o primeiro quadro em que ele aparece. */
function birth(k: number, sparks: Float32Array): { elapsed: number; x: number; y: number; size: number } {
  for (let t = 0; t <= MORPH_SECONDS; t += 0.002) {
    const out = at(t, sparks);
    if (out[k * 3 + 2] > 0) return { elapsed: t, x: out[k * 3], y: out[k * 3 + 1], size: out[k * 3 + 2] };
  }
  throw new Error(`o ponto solto ${k} nunca apareceu`);
}

describe('pontos soltos na troca de veículo', () => {
  test('são poucos: menos de 4% dos pontos do carro', () => {
    expect(SPARK_COUNT).toBeGreaterThan(0);
    expect(SPARK_COUNT).toBeLessThan(DOT_COUNT * 0.04);
  });

  test('cada um sai de um ponto do carro, no instante em que aquele ponto começa a viajar', () => {
    const { delay, sparks } = plan();
    for (let k = 0; k < SPARK_COUNT; k++) {
      const b = birth(k, sparks);
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < COUNT; i++) {
        const d = Math.hypot(FROM[i * 3] - b.x, FROM[i * 3 + 1] - b.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      expect(bestD).toBeLessThan(0.5);
      expect(b.elapsed).toBeCloseTo(delay[best] * MORPH_SECONDS, 1);
    }
  });

  test('vão para fora do carro: se afastam do centro dele', () => {
    const { sparks } = plan();
    for (let k = 0; k < SPARK_COUNT; k++) {
      const b = birth(k, sparks);
      const later = at(b.elapsed + 0.2, sparks);
      const before = Math.hypot(b.x - CENTER.x, b.y - CENTER.y);
      const after = Math.hypot(later[k * 3] - CENTER.x, later[k * 3 + 1] - CENTER.y);
      expect(after).toBeGreaterThan(before);
    }
  });

  test('sutis: andam pouco, encolhem e somem antes do fim da troca', () => {
    const { sparks } = plan();
    for (let k = 0; k < SPARK_COUNT; k++) {
      const b = birth(k, sparks);
      let last = b.size;
      for (let t = b.elapsed; t <= MORPH_SECONDS; t += 0.02) {
        const out = at(t, sparks);
        expect(Math.hypot(out[k * 3] - b.x, out[k * 3 + 1] - b.y)).toBeLessThanOrEqual(SPARK_DISTANCE.max + 1e-4);
        expect(out[k * 3 + 2]).toBeLessThanOrEqual(last + 1e-6);
        last = out[k * 3 + 2];
      }
    }
    const end = at(MORPH_SECONDS, sparks);
    for (let k = 0; k < SPARK_COUNT; k++) expect(end[k * 3 + 2]).toBe(0);
    // Antes da troca começar, nenhum aparece.
    const start = at(0, sparks);
    for (let k = 0; k < SPARK_COUNT; k++) expect(start[k * 3 + 2]).toBe(0);
  });

  test('saem mais da borda do carro que do meio dele, onde dá para ver que se soltam', () => {
    // Um carro cheio: uma grade de 40 × 15 pontos.
    const grid: number[] = [];
    for (let gx = 0; gx < 40; gx++) for (let gy = 0; gy < 15; gy++) grid.push(40 + gx * 8, 100 + gy * 8, 1);
    const n = grid.length / 3;
    const delay = new Float32Array(n);
    const sparks = new Float32Array(SPARK_COUNT * SPARK_STRIDE);
    planSparks(grid, delay, n, PHASES, sparks);
    // Distância ao centro em fração da meia largura e da meia altura (1 = na borda).
    const edge = (x: number, y: number) => Math.max(Math.abs(x - 196) / 156, Math.abs(y - 156) / 56);
    let all = 0;
    for (let i = 0; i < n; i++) all += edge(grid[i * 3], grid[i * 3 + 1]);
    let picked = 0;
    for (let k = 0; k < SPARK_COUNT; k++) picked += edge(sparks[k * SPARK_STRIDE], sparks[k * SPARK_STRIDE + 1]);
    expect(picked / SPARK_COUNT).toBeGreaterThan(all / n + 0.15);
  });

  test('não são maiores que o ponto de onde saíram', () => {
    const { sparks } = plan();
    for (let k = 0; k < SPARK_COUNT; k++) expect(birth(k, sparks).size).toBeLessThanOrEqual(1.11);
  });

  test('cada troca solta um desenho diferente', () => {
    const a = plan().sparks;
    const b = plan([2.2, 0.4, 3.3, 1.1]).sparks;
    let differ = 0;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-3) differ++;
    expect(differ).toBeGreaterThan(a.length / 2);
  });
});
