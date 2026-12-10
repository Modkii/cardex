/**
 * Um quadro da abertura: põe em `live` onde cada ponto está, conforme a fase
 * que `openingFrame` (timeline.ts) deu. Planeja cada troca na primeira vez em
 * que a fase aparece e devolve a fase já planejada, para o próximo quadro.
 *
 * Com "reduzir movimento" (spec, 13.4) os pontos nascem na logo e ficam nela:
 * a camada só faz os fades.
 */
import { morphStep, planMorph } from '@/scene/morph';

import { planDissolve } from './motion';
import type { OpeningPhase } from './timeline';

/** A fase que o quadro já planejou. */
export const STEP = { NONE: 0, FORM: 1, HOLD: 2, MORPH: 3, DISSOLVE: 4, DONE: 5 } as const;

export interface OpeningBuffers {
  count: number;
  /** De onde a troca atual parte (os pontos espalhados, depois a logo). */
  from: Float32Array;
  /** Onde os pontos estão agora: o que se desenha. */
  live: Float32Array;
  logo: Float32Array;
  car: Float32Array;
  /** Para onde os pontos vão ao dissolver; preenchido aqui. */
  target: Float32Array;
  ctrl: Float32Array;
  delay: Float32Array;
  formTap: number[];
  morphTap: number[];
  phases: number[];
  dissolveDistance: number;
}

export function openingStep(
  phase: OpeningPhase,
  progress: number,
  planned: number,
  reducedMotion: boolean,
  b: OpeningBuffers,
): number {
  'worklet';
  // Números literais: um worklet não deve depender de constantes do módulo (veja worklets.test.ts).
  const code = phase === 'form' ? 1 : phase === 'hold' ? 2 : phase === 'morph' ? 3 : phase === 'dissolve' ? 4 : 5;
  const n = b.count * 3;
  if (code === 5 || planned === 5) return 5;

  if (reducedMotion) {
    if (planned === 0) for (let i = 0; i < n; i++) b.live[i] = b.logo[i];
    return code;
  }

  if (code !== planned) {
    if (code === 1) {
      planMorph(b.from, b.logo, b.count, b.formTap[0], b.formTap[1], b.phases, b.ctrl, b.delay);
    } else if (code === 2) {
      // A logo fica exatamente formada, mesmo se o último quadro da formação veio antes do fim.
      for (let i = 0; i < n; i++) b.live[i] = b.logo[i];
    } else {
      for (let i = 0; i < n; i++) b.from[i] = b.live[i];
      let to = b.car;
      if (code === 4) {
        planDissolve(b.from, b.count, b.dissolveDistance, b.target);
        to = b.target;
      }
      planMorph(b.from, to, b.count, b.morphTap[0], b.morphTap[1], b.phases, b.ctrl, b.delay);
    }
  }
  if (code === 1) morphStep(progress, b.from, b.logo, b.ctrl, b.delay, b.count, b.live);
  else if (code === 3) morphStep(progress, b.from, b.car, b.ctrl, b.delay, b.count, b.live);
  else if (code === 4) morphStep(progress, b.from, b.target, b.ctrl, b.delay, b.count, b.live);
  return code;
}
