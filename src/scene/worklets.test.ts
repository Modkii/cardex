import { planDissolve } from '../opening/motion';
import { OPENING } from '../opening/openingConfig';
import { STEP, openingStep } from '../opening/step';
import { becomesCar, openingFrame, phaseStart } from '../opening/timeline';

import { groundUniforms } from './groundShader';
import { easeInOutCubic, morphStep, planMorph, silhouetteOpacity } from './morph';
import { SPARK_COUNT, SPARK_STRIDE, planSparks, sparkStep } from './sparks';

/**
 * Roda um worklet como a thread de animação roda: o código que o plugin dos
 * worklets guardou (`__initData.code`), sem o escopo do módulo, só com o que
 * ele leva em `__closure`. No Jest, chamar a função direto usa o escopo do
 * módulo e esconde erros que no iPhone derrubam o app (em 2026-12-09, um valor
 * padrão de parâmetro lendo uma constante do módulo: tocar no carro fechava o app).
 */
function onUiThread<F extends (...args: never[]) => unknown>(fn: F): F {
  const worklet = fn as F & { __initData?: { code: string }; __closure?: unknown };
  if (worklet.__initData === undefined) throw new Error(`${fn.name} não é um worklet`);
  const compiled = new Function(`"use strict"; return ${worklet.__initData.code};`)() as F;
  return ((...args: Parameters<F>) => compiled.apply({ __closure: worklet.__closure }, args)) as F;
}

// Um carro pequeno: 300 pontos numa elipse, e o destino um pouco deslocado.
const COUNT = 300;
const FROM = new Float32Array(COUNT * 3);
const TO = new Float32Array(COUNT * 3);
for (let i = 0; i < COUNT; i++) {
  const a = (i / COUNT) * Math.PI * 2;
  FROM.set([200 + 150 * Math.cos(a), 150 + 70 * Math.sin(a), 0.8 + (i % 5) * 0.1], i * 3);
  TO.set([190 + 140 * Math.cos(a), 155 + 60 * Math.sin(a), 1], i * 3);
}
const PHASES = [0.9, 2.1, 4.4, 1.3];

/** A troca inteira, como o worklet da `DotScene` faz: planeja e anda alguns quadros. */
function swap(fns: { planMorph: typeof planMorph; morphStep: typeof morphStep; planSparks: typeof planSparks; sparkStep: typeof sparkStep }) {
  const ctrl = new Float32Array(COUNT * 2);
  const delay = new Float32Array(COUNT);
  const sparks = new Float32Array(SPARK_COUNT * SPARK_STRIDE);
  const live = new Float32Array(COUNT * 3);
  const spark = new Float32Array(SPARK_COUNT * 3);
  fns.planMorph(FROM, TO, COUNT, 120, 160, PHASES, ctrl, delay);
  fns.planSparks(FROM, delay, COUNT, PHASES, sparks);
  const frames: number[] = [];
  for (const seconds of [0.2, 0.6, 1]) {
    fns.morphStep(seconds / 1.6, FROM, TO, ctrl, delay, COUNT, live);
    fns.sparkStep(seconds, sparks, spark);
    frames.push(...live, ...spark);
  }
  return frames;
}

describe('as contas da cena rodam na thread de animação', () => {
  test('a troca e os pontos soltos dão o mesmo resultado lá e no JavaScript', () => {
    const js = swap({ planMorph, morphStep, planSparks, sparkStep });
    const ui = swap({
      planMorph: onUiThread(planMorph),
      morphStep: onUiThread(morphStep),
      planSparks: onUiThread(planSparks),
      sparkStep: onUiThread(sparkStep),
    });
    expect(ui).toEqual(js);
    // Os pontos soltos apareceram em algum quadro: a comparação não foi entre dois vazios.
    expect(js.some((v, i) => i % 3 === 2 && v > 0)).toBe(true);
  });

  test('as curvas da troca também', () => {
    for (const p of [0, 0.25, 0.5, 0.9, 1]) {
      expect(onUiThread(easeInOutCubic)(p)).toBe(easeInOutCubic(p));
      expect(onUiThread(silhouetteOpacity)(p)).toEqual(silhouetteOpacity(p));
    }
  });

  test('os uniforms do chão e do céu também', () => {
    const ui = onUiThread(groundUniforms)(12.5, 3, 0.4, 0.5, [1, 1, 1]);
    expect(ui).toEqual(groundUniforms(12.5, 3, 0.4, 0.5, [1, 1, 1]));
    // 12,5 s a uma gota a cada 5,2 s, mais 3 gotas das trocas: não é uma comparação entre dois vazios.
    expect(ui.uClock).toBeCloseTo(12.5 / 5.2 + 3, 9);
    expect(ui.uPulse).toBe(0.4);
  });

  test('a abertura também: fases, prazo da cena e o dissolver', () => {
    const inputs = [
      { elapsed: 0.6, readyAt: -1, signedIn: true, anchorAt: -1, reducedMotion: false },
      { elapsed: 1.75, readyAt: 0.1, signedIn: true, anchorAt: 0.2, reducedMotion: false },
      { elapsed: 3.6, readyAt: 2.0, signedIn: true, anchorAt: -1, reducedMotion: false },
      { elapsed: 2.4, readyAt: 2.0, signedIn: false, anchorAt: 1.0, reducedMotion: false },
      { elapsed: 1.9, readyAt: 1.7, signedIn: true, anchorAt: 1.7, reducedMotion: true },
    ];
    const phases = new Set<string>();
    for (const input of inputs) {
      const ui = onUiThread(openingFrame)(input, OPENING);
      expect(ui).toEqual(openingFrame(input, OPENING));
      expect(onUiThread(phaseStart)(input, OPENING)).toBe(phaseStart(input, OPENING));
      expect(onUiThread(becomesCar)(input, OPENING)).toBe(becomesCar(input, OPENING));
      phases.add(ui.phase);
    }
    // Não é uma comparação entre cinco quadros iguais.
    expect([...phases].sort()).toEqual(['dissolve', 'form', 'morph']);
    const js = new Float32Array(COUNT * 3);
    const ui = new Float32Array(COUNT * 3);
    planDissolve(FROM, COUNT, 40, js);
    onUiThread(planDissolve)(FROM, COUNT, 40, ui);
    expect(ui).toEqual(js);
  });
});

test('openingStep roda na thread de animação, com e sem reduzir movimento', () => {
  const step = onUiThread(openingStep);
  for (const reduced of [false, true]) {
    const b = {
      count: COUNT, from: FROM.slice(), live: FROM.slice(), logo: TO.slice(), car: FROM.slice(),
      target: new Float32Array(COUNT * 3), ctrl: new Float32Array(COUNT * 2), delay: new Float32Array(COUNT),
      formTap: [10, 10], morphTap: [200, 150], phases: PHASES, dissolveDistance: 40,
    };
    let planned: number = STEP.NONE;
    for (const [phase, p] of [['form', 0.5], ['hold', 0], ['dissolve', 0.5], ['done', 1]] as const) planned = step(phase, p, planned, reduced, b);
    expect(planned).toBe(STEP.DONE);
  }
});
