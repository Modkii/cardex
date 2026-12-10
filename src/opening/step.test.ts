import { STEP, openingStep, type OpeningBuffers } from './step';

const COUNT = 200;

function buffers(): OpeningBuffers {
  const logo = new Float32Array(COUNT * 3);
  const car = new Float32Array(COUNT * 3);
  const from = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const a = (i / COUNT) * Math.PI * 2;
    logo.set([195 + 120 * Math.cos(a), 400 + 50 * Math.sin(a), 1], i * 3);
    car.set([195 + 150 * Math.cos(a), 150 + 60 * Math.sin(a), 0.9], i * 3);
    from.set([(i * 37) % 390, (i * 91) % 844, 0.05], i * 3);
  }
  return {
    count: COUNT,
    from,
    live: from.slice(),
    logo,
    car,
    target: new Float32Array(COUNT * 3),
    ctrl: new Float32Array(COUNT * 2),
    delay: new Float32Array(COUNT),
    formTap: [35, 470],
    morphTap: [195, 400],
    phases: [0.9, 2.1, 4.4, 1.3],
    dissolveDistance: 40,
  };
}

/** Uma abertura inteira, quadro a quadro, como o worklet da camada anda. */
function run(reducedMotion: boolean, ending: 'morph' | 'dissolve', onFrame: (b: OpeningBuffers, phase: string) => void) {
  const b = buffers();
  let planned: number = STEP.NONE;
  const frames: [string, number][] = [];
  for (let p = 0; p <= 1; p += 0.1) frames.push(['form', p]);
  frames.push(['hold', 0], ['hold', 0]);
  for (let p = 0; p <= 1; p += 0.1) frames.push([ending, p]);
  frames.push(['done', 1]);
  for (const [phase, progress] of frames) {
    planned = openingStep(phase as 'form', progress, planned, reducedMotion, b);
    onFrame(b, phase);
  }
  return planned;
}

const maxDistance = (a: Float32Array, b: Float32Array) => {
  let max = 0;
  for (let i = 0; i < COUNT; i++) max = Math.max(max, Math.hypot(a[i * 3] - b[i * 3], a[i * 3 + 1] - b[i * 3 + 1]));
  return max;
};

describe('openingStep', () => {
  test('com "reduzir movimento", os pontos ficam parados na logo em todas as fases (spec, 13.4: só fades)', () => {
    let frames = 0;
    run(true, 'dissolve', (b, phase) => {
      if (phase === 'done') return;
      frames++;
      expect(maxDistance(b.live, b.logo)).toBe(0);
    });
    run(true, 'morph', (b, phase) => {
      if (phase !== 'done') expect(maxDistance(b.live, b.logo)).toBe(0);
    });
    expect(frames).toBeGreaterThan(20);
  });

  test('sem reduzir movimento, os pontos escorrem para a logo e seguram nela exata', () => {
    const b = buffers();
    let planned = openingStep('form', 0, STEP.NONE, false, b);
    expect(planned).toBe(STEP.FORM);
    planned = openingStep('form', 0.5, planned, false, b);
    expect(maxDistance(b.live, b.logo)).toBeGreaterThan(5);
    planned = openingStep('hold', 0, planned, false, b);
    expect(planned).toBe(STEP.HOLD);
    expect(maxDistance(b.live, b.logo)).toBeLessThan(1e-3);
  });

  test('a logo vira o carro e termina exatamente nele', () => {
    run(false, 'morph', (b, phase) => {
      if (phase === 'done') expect(maxDistance(b.live, b.car)).toBeLessThan(1e-3);
    });
  });

  test('ao dissolver, os pontos se afastam da logo e somem', () => {
    let last: OpeningBuffers | null = null;
    run(false, 'dissolve', (b, phase) => {
      if (phase !== 'done') last = b;
    });
    const b = last as unknown as OpeningBuffers;
    expect(maxDistance(b.live, b.logo)).toBeGreaterThan(30);
    for (let i = 0; i < COUNT; i++) expect(b.live[i * 3 + 2]).toBeLessThan(1e-3);
  });

  test('devolve DONE no fim, e DONE não mexe mais em nada', () => {
    const b = buffers();
    expect(run(false, 'morph', () => undefined)).toBe(STEP.DONE);
    const before = b.live.slice();
    expect(openingStep('done', 1, STEP.DONE, false, b)).toBe(STEP.DONE);
    expect(b.live).toEqual(before);
  });
});
