import { Marbling } from '../../scripts/ink/marbling';

import { INK_FRACTION } from './inkDots';
import { FLOW_SPEED_P90, GRID_PAD, LiveInk, MIN_POOL } from './liveInk';
import { BAND_WIDTH, DROP_SECONDS, SETTLE_TAU, dropRadius } from './water';

const K = 0.45;
const BOX = { width: 390, height: 844 };

function make(options: Partial<ConstructorParameters<typeof LiveInk>[0]> = {}) {
  return new LiveInk({ points: [], scale: K, seed: 5, ...BOX, ...options });
}

function run(ink: LiveInk, seconds: number, dt = 1 / 30) {
  for (let i = 0, n = Math.round(seconds / dt); i < n; i++) ink.step(dt);
}

describe('LiveInk: a água parada', () => {
  test('começa com a tinta que recebeu, parada', () => {
    const ink = make({ points: [10, 20, 300, 400, 150, 700] });
    expect(ink.count).toBe(3);
    expect(ink.settled).toBe(true);
    expect(ink.flow).toBeLessThan(0.01);
    expect(ink.step(1 / 30)).toBe(false);
    run(ink, 2);
    expect(Array.from(ink.x.slice(0, 3))).toEqual([10, 300, 150]);
    expect(Array.from(ink.y.slice(0, 3))).toEqual([20, 400, 700]);
  });

  test('guarda pelo menos uma gota grande, mesmo começando vazia', () => {
    const ink = make();
    expect(ink.capacity).toBe(MIN_POOL);
    expect(ink.count).toBe(0);
  });

  test('com mais tinta do que cabe, ficam os pontos mais novos', () => {
    const ink = make({ points: [1, 1, 2, 2, 3, 3, 4, 4], capacity: 2 });
    expect(ink.count).toBe(2);
    expect(Array.from(ink.x)).toEqual([3, 4]);
  });

  test('passos que não são tempo não mexem em nada', () => {
    const ink = make({ points: [10, 20] });
    ink.drop(100, 100, 1);
    for (const dt of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(ink.step(dt)).toBe(false);
    expect(ink.time).toBe(0);
    expect(ink.count).toBe(1);
  });

  test('uma gota fora dos números é ignorada', () => {
    const ink = make();
    ink.drop(Number.NaN, 100, 1);
    ink.drop(100, 100, 0);
    ink.drop(100, 100, Number.NaN);
    expect(ink.settled).toBe(true);
  });
});

describe('LiveInk: uma gota', () => {
  test('abre em 1,45 s e deixa um anel do tamanho do portfólio, com água no meio', () => {
    const ink = make({ speed: 0 });
    ink.drop(200, 400, 1);
    expect(ink.settled).toBe(false);
    run(ink, DROP_SECONDS + 0.1);
    expect(ink.settled).toBe(true);

    const band = BAND_WIDTH * K;
    const radius = dropRadius(1) * K;
    const expected = Math.round(Math.PI * band * band * 0.36 * (6 / 7));
    // O anel, mais 8% de halo e alguns respingos.
    expect(ink.count).toBeGreaterThan(expected * 1.07);
    expect(ink.count).toBeLessThan(expected * 1.25);

    const water = radius * Math.sqrt(1 - INK_FRACTION);
    let inRing = 0;
    let inWater = 0;
    for (let i = 0; i < ink.count; i++) {
      const d = Math.hypot((ink.x[i] ?? 0) - 200, (ink.y[i] ?? 0) - 400);
      if (d < water * 0.97) inWater++;
      else if (d <= radius * 1.001) inRing++;
    }
    expect(inWater).toBe(0);
    expect(inRing).toBeGreaterThan(expected * 0.98);
    expect(inRing).toBeLessThan(expected * 1.02);
  });

  test('empurra a tinta que já estava: quem está a d do centro vai para raiz(d² + R²)', () => {
    const ink = make({ points: [200 + 30, 400, 200, 400 - 120, 200 - 300, 400], speed: 0 });
    ink.drop(200, 400, 0.8);
    run(ink, DROP_SECONDS + 0.1);
    const R = dropRadius(0.8) * K;
    expect((ink.x[0] ?? 0) - 200).toBeCloseTo(Math.hypot(30, R), 2);
    expect(ink.y[0]).toBeCloseTo(400, 3);
    expect(400 - (ink.y[1] ?? 0)).toBeCloseTo(Math.hypot(120, R), 2);
    expect(200 - (ink.x[2] ?? 0)).toBeCloseTo(Math.hypot(300, R), 2);
  });

  test('com atraso, a gota só começa a abrir na hora dela', () => {
    const ink = make({ points: [230, 400], speed: 0 });
    ink.drop(200, 400, 1, 0.4);
    run(ink, 0.3);
    expect(ink.count).toBe(1);
    expect(ink.x[0]).toBe(230);
    expect(ink.settled).toBe(false);
    run(ink, 0.3);
    expect(ink.count).toBeGreaterThan(1);
    expect(ink.x[0] ?? 0).toBeGreaterThan(230);
  });

  test('um passo comprido dá o mesmo anel que muitos curtos', () => {
    const fine = make({ points: [240, 400], speed: 0 });
    const coarse = make({ points: [240, 400], speed: 0 });
    fine.drop(200, 400, 1);
    coarse.drop(200, 400, 1);
    run(fine, 2, 1 / 60);
    run(coarse, 2, 1 / 10);
    expect(coarse.x[0]).toBeCloseTo(fine.x[0] ?? 0, 2);
    expect(Math.abs(coarse.count - fine.count)).toBeLessThan(fine.count * 0.01);
  });
});

describe('LiveInk: o fluxo do portfólio', () => {
  test('acorda com a gota, marmoriza e assenta em cerca de meio minuto', () => {
    const ink = make();
    ink.drop(200, 400, 1);
    run(ink, DROP_SECONDS + 0.1);
    expect(ink.flow).toBeGreaterThan(0.7);
    expect(ink.settled).toBe(false);
    const before = Array.from(ink.x.slice(0, 200));
    run(ink, 4);
    const moved = before.filter((x: number, i: number) => Math.abs((ink.x[i] ?? 0) - x) > 0.5).length;
    expect(moved).toBeGreaterThan(100);
    run(ink, SETTLE_TAU * 6);
    expect(ink.settled).toBe(true);
    const rest = Array.from(ink.x.slice(0, 200));
    expect(ink.step(1 / 30)).toBe(false);
    run(ink, 2);
    expect(Array.from(ink.x.slice(0, 200))).toEqual(rest);
  });

  test('um gesto acorda a água de novo', () => {
    const ink = make({ points: [100, 100, 200, 300, 300, 600] });
    expect(ink.settled).toBe(true);
    ink.wake();
    expect(ink.settled).toBe(false);
    expect(ink.flow).toBeCloseTo(1, 5);
    run(ink, 3);
    expect(ink.x[0]).not.toBe(100);
  });

  test('rolar a página mexe na água de leve e ela para logo depois', () => {
    const ink = make({ points: [100, 100, 200, 300, 300, 600] });
    for (let i = 0; i < 15; i++) {
      ink.scroll(-4000);
      ink.step(1 / 30);
    }
    expect(ink.flow).toBeGreaterThan(0.3);
    expect(ink.flow).toBeLessThanOrEqual(0.35 + 1e-9);
    expect(ink.settled).toBe(false);
    expect(ink.x[0]).not.toBe(100);
    run(ink, 1);
    expect(ink.flow).toBeLessThan(0.01);
    expect(ink.settled).toBe(true);
    ink.scroll(Number.NaN);
    expect(ink.settled).toBe(true);
  });

  test('é a simulação do portfólio: cada ponto anda como o da simulação que gera as chapas', () => {
    const water = { x: 520, y: 1730 };
    const sim = new Marbling({ density: 36 * K * K, seed: 11 });
    const ink = make({ seed: 11, water });
    sim.sequence(water.x + 210 / K, water.y + 380 / K, 1);
    ink.drop(210, 380, 1);
    const dt = 1 / 30;
    const compare = () => {
      let total = 0;
      let worst = 0;
      for (let i = 0; i < ink.count; i++) {
        const x = ((sim.x[i] ?? 0) - water.x) * K;
        const y = ((sim.y[i] ?? 0) - water.y) * K;
        const error = Math.hypot((ink.x[i] ?? 0) - x, (ink.y[i] ?? 0) - y);
        total += error;
        worst = Math.max(worst, error);
      }
      return { mean: total / ink.count, worst };
    };
    for (let i = 0; i < 60; i++) {
      sim.step(dt);
      ink.step(dt);
    }
    expect(ink.count).toBe(sim.count);
    const opened = Array.from(sim.x.slice(0, sim.count));
    let early = compare();
    // Logo depois de a gota abrir, a diferença é uma fração de ponto de tinta (1,3 pt).
    expect(early.mean).toBeLessThan(0.4);
    expect(early.worst).toBeLessThan(1.5);
    for (let i = 0; i < 90; i++) {
      sim.step(dt);
      ink.step(dt);
    }
    // Em 3 s o fluxo leva a tinta vários pontos; a diferença para a conta exata fica abaixo de um ponto de tinta.
    const travel = opened.reduce((sum, x, i) => sum + Math.abs(((sim.x[i] ?? 0) - x) * K), 0) / opened.length;
    expect(travel).toBeGreaterThan(3);
    early = compare();
    expect(early.mean).toBeLessThan(1);
    expect(early.worst).toBeLessThan(3);
  });
});

describe('LiveInk: o ritmo dos quadros', () => {
  test('com a água parada não há próximo quadro', () => {
    expect(make({ points: [10, 20] }).frameDelay).toBe(Number.POSITIVE_INFINITY);
  });

  test('com uma gota abrindo, 30 quadros por segundo', () => {
    const ink = make();
    ink.drop(200, 400, 1);
    expect(ink.frameDelay).toBeCloseTo(1 / 30, 6);
    run(ink, 1);
    expect(ink.frameDelay).toBeCloseTo(1 / 30, 6);
  });

  test('uma gota com atraso ainda não acelera os quadros: o fluxo é que manda', () => {
    const ink = make({ points: [10, 20] });
    ink.drop(200, 400, 1, 2);
    // Fluxo inteiro: 0,7 pt na velocidade de 90% da tinta, sem passar de 30 quadros por segundo.
    expect(ink.frameDelay).toBeCloseTo(Math.max(1 / 30, 0.7 / (FLOW_SPEED_P90 * K)), 6);
  });

  test('depois, a tinta anda no máximo meio ponto de tinta por quadro, e os quadros se espaçam com a água assentando', () => {
    const ink = make();
    ink.drop(200, 400, 1);
    run(ink, DROP_SECONDS + 0.1);
    const strong = ink.frameDelay;
    expect(strong).toBeCloseTo(Math.max(1 / 30, 0.7 / (FLOW_SPEED_P90 * K * ink.flow)), 6);
    run(ink, 10);
    expect(ink.frameDelay).toBeGreaterThan(strong * 2);
    run(ink, 10);
    expect(ink.frameDelay).toBeCloseTo(1 / 4, 6);
  });
  test('com a água parada, a rolagem acelera os quadros já no primeiro, sem esperar a velocidade subir', () => {
    const ink = make({ points: [10, 20] });
    ink.scroll(2200);
    expect(ink.frameDelay).toBeCloseTo(Math.max(1 / 30, 0.7 / (FLOW_SPEED_P90 * K * 0.35)), 6);
    expect(ink.frameDelay).toBeLessThan(0.1);
  });
});

describe('LiveInk: o limite de tinta', () => {
  test('quando a água enche, sai primeiro a tinta empurrada para fora da tela', () => {
    const points = [];
    for (let i = 0; i < 1500; i++) points.push(-GRID_PAD - 10, 100 + (i % 600));
    for (let i = 0; i < 1500; i++) points.push(20 + (i % 300), 700 + (i % 100));
    const ink = make({ points, capacity: 5000, speed: 0 });
    ink.drop(200, 300, 0.8);
    run(ink, DROP_SECONDS + 0.1);
    let outside = 0;
    let inside = 0;
    for (let i = 0; i < ink.count; i++) {
      if ((ink.x[i] ?? 0) < -GRID_PAD) outside++;
      else if ((ink.y[i] ?? 0) >= 700) inside++;
    }
    expect(outside).toBe(0);
    // A tinta da tela que estava longe da gota continua lá.
    expect(inside).toBe(1500);
  });

  test('se ainda faltar lugar, sai a mais antiga, como no pool do portfólio', () => {
    const old = [];
    for (let i = 0; i < 2000; i++) old.push(5 + (i % 300), 800 - (i % 30));
    const ink = make({ points: old, capacity: 3000, speed: 0 });
    ink.drop(200, 300, 1);
    run(ink, DROP_SECONDS + 0.1);
    // A gota tem mais de 3.000 pontos: não sobra nenhum dos antigos, e a conta não passa do limite.
    expect(ink.count).toBeLessThanOrEqual(3000);
    expect(ink.count).toBeGreaterThan(2500);
    for (let i = 0; i < ink.count; i++) expect(ink.y[i] ?? 0).toBeLessThan(700);
  });

  test('enquanto cabe, nada some', () => {
    const ink = make({ points: [-900, -900], capacity: 9000, speed: 0 });
    ink.drop(200, 400, 0.7);
    run(ink, DROP_SECONDS + 0.1);
    expect(ink.count).toBeGreaterThan(1500);
    expect(ink.count).toBeLessThan(9000);
    expect(ink.x[0] ?? 0).toBeLessThan(-800);
  });
});
