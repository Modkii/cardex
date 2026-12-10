/**
 * As fases da abertura (spec, 13.4): formar, segurar, e virar o carro ou se
 * dissolver. Funções puras do tempo; rodam na thread de UI a cada quadro, por
 * isso são worklets, sem valor padrão nos parâmetros (ver `worklets.test.ts`).
 */
import type { OpeningTimes } from './openingConfig';

export type OpeningPhase = 'form' | 'hold' | 'morph' | 'dissolve' | 'done';

export interface OpeningInput {
  /** Segundos desde que a abertura montou. */
  elapsed: number;
  /** Segundo em que a sessão foi lida; −1 enquanto não foi. */
  readyAt: number;
  signedIn: boolean;
  /** Segundo em que a cena informou a posição; −1 enquanto não informou. */
  anchorAt: number;
  reducedMotion: boolean;
}

export interface OpeningFrame {
  phase: OpeningPhase;
  /** De 0 a 1 dentro da fase (1 em `hold` e `done`). */
  progress: number;
  /** Opacidade da camada preta. */
  backdrop: number;
  /** Opacidade dos pontos (só muda com "reduzir movimento"). */
  dots: number;
}

function clamp01(x: number): number {
  'worklet';
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function formSeconds(input: OpeningInput, times: OpeningTimes): number {
  'worklet';
  return input.reducedMotion ? times.reducedFadeS : times.formS;
}

/**
 * Até quando a abertura espera a posição da cena: `anchorTimeoutS` depois de a
 * logo poder sair (formada, o mínimo segurado e a sessão lida).
 */
function anchorDeadline(input: OpeningInput, times: OpeningTimes): number {
  'worklet';
  return Math.max(formSeconds(input, times) + times.holdMinS, input.readyAt) + times.anchorTimeoutS;
}

/** A logo vira o carro (e não se dissolve): logado, com movimento, e a cena se mostrou a tempo. */
export function becomesCar(input: OpeningInput, times: OpeningTimes): boolean {
  'worklet';
  return (
    input.signedIn &&
    !input.reducedMotion &&
    input.readyAt >= 0 &&
    input.anchorAt >= 0 &&
    input.anchorAt <= anchorDeadline(input, times)
  );
}

/** O segundo em que a fase 3 (virar o carro ou se dissolver) começa; −1 enquanto a sessão não foi lida. */
export function phaseStart(input: OpeningInput, times: OpeningTimes): number {
  'worklet';
  if (input.readyAt < 0) return -1;
  const earliest = Math.max(formSeconds(input, times) + times.holdMinS, input.readyAt);
  if (becomesCar(input, times)) return Math.max(earliest, input.anchorAt);
  // Logado, com movimento e sem a cena: espera a posição até o prazo, depois se dissolve.
  if (input.signedIn && !input.reducedMotion) return anchorDeadline(input, times);
  return earliest;
}

export function openingFrame(input: OpeningInput, times: OpeningTimes): OpeningFrame {
  'worklet';
  const reduced = input.reducedMotion;
  const form = formSeconds(input, times);
  const start = phaseStart(input, times);
  if (start < 0 || input.elapsed < start) {
    if (input.elapsed < form) {
      const progress = clamp01(input.elapsed / form);
      return { phase: 'form', progress, backdrop: 1, dots: reduced ? progress : 1 };
    }
    return { phase: 'hold', progress: 1, backdrop: 1, dots: 1 };
  }
  const car = becomesCar(input, times);
  const span = car ? times.morphS : reduced ? times.reducedFadeS : times.dissolveS;
  const since = input.elapsed - start;
  const progress = clamp01(since / span);
  const backdrop = 1 - clamp01(since / (reduced ? times.reducedFadeS : times.backdropS));
  const dots = reduced ? 1 - progress : 1;
  if (progress >= 1 && backdrop <= 0) return { phase: 'done', progress: 1, backdrop: 0, dots };
  return { phase: car ? 'morph' : 'dissolve', progress, backdrop, dots };
}
