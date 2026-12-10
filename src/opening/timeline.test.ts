import { OPENING } from './openingConfig';
import { openingFrame, phaseStart, type OpeningInput } from './timeline';

const base: OpeningInput = { elapsed: 0, readyAt: -1, signedIn: true, anchorAt: -1, reducedMotion: false };
const at = (over: Partial<OpeningInput>) => openingFrame({ ...base, ...over }, OPENING);

describe('openingFrame', () => {
  test('forma até formS, com progresso 0–1 e a camada opaca', () => {
    expect(at({ elapsed: 0.6 })).toEqual({ phase: 'form', progress: 0.5, backdrop: 1, dots: 1 });
  });

  test('segura depois de formar enquanto a sessão não chega', () => {
    const frame = at({ elapsed: 2.0 });
    expect(frame.phase).toBe('hold');
    expect(frame.backdrop).toBe(1);
  });

  test('sessão lida cedo: ainda forma inteira e segura o mínimo', () => {
    const early = { readyAt: 0.1, anchorAt: 0.2 };
    expect(at({ ...early, elapsed: 1.0 }).phase).toBe('form');
    expect(at({ ...early, elapsed: 1.6 }).phase).toBe('hold');
    const frame = at({ ...early, elapsed: 1.75 });
    expect(frame.phase).toBe('morph');
    expect(frame.progress).toBeCloseTo(0.05 / 1.6, 6);
  });

  test('a fase 3 espera a sessão e a âncora', () => {
    const input = { ...base, readyAt: 2.0, anchorAt: 2.4 };
    expect(phaseStart({ ...input, elapsed: 2.4 }, OPENING)).toBeCloseTo(2.4, 9);
    expect(at({ ...input, elapsed: 2.3 }).phase).toBe('hold');
    expect(at({ ...input, elapsed: 2.4 })).toMatchObject({ phase: 'morph', progress: 0 });
    expect(at({ ...input, elapsed: 4.0 }).phase).toBe('done');
  });

  test('a camada preta some em backdropS a partir da fase 3', () => {
    const input = { readyAt: 1.7, anchorAt: 1.7 };
    expect(at({ ...input, elapsed: 1.6 }).backdrop).toBe(1);
    expect(at({ ...input, elapsed: 2.2 }).backdrop).toBeCloseTo(0.5, 6);
    expect(at({ ...input, elapsed: 2.7 }).backdrop).toBe(0);
  });

  test('sem usuário, dissolve em vez de virar o carro', () => {
    const input = { signedIn: false, readyAt: 2.0, anchorAt: 1.0 };
    expect(at({ ...input, elapsed: 2.4 })).toMatchObject({ phase: 'dissolve' });
    expect(at({ ...input, elapsed: 2.4 }).progress).toBeCloseTo(0.5, 6);
    expect(at({ ...input, elapsed: 2.5 }).backdrop).toBeCloseTo(0.5, 6);
    // Os pontos somem em 2,8 s; a camada preta, que leva 1,0 s, só em 3,0 s.
    expect(at({ ...input, elapsed: 2.8 }).phase).toBe('dissolve');
    expect(at({ ...input, elapsed: 3.0 }).phase).toBe('done');
  });

  test('logado sem âncora, dissolve depois de anchorTimeoutS', () => {
    const input = { readyAt: 2.0, anchorAt: -1 };
    expect(at({ ...input, elapsed: 3.0 }).phase).toBe('hold');
    expect(at({ ...input, elapsed: 3.6 }).phase).toBe('dissolve');
  });

  test('a âncora que chega depois do prazo não volta a virar o carro', () => {
    // Prazo: 2,0 + 1,5 = 3,5 s. A âncora em 3,7 chega com os pontos já se dissolvendo.
    expect(at({ readyAt: 2.0, anchorAt: 3.7, elapsed: 3.8 }).phase).toBe('dissolve');
  });

  test('com reduzir movimento, só fades', () => {
    const reduced = { reducedMotion: true };
    expect(at({ ...reduced, elapsed: 0.2 })).toEqual({ phase: 'form', progress: 0.5, backdrop: 1, dots: 0.5 });
    expect(at({ ...reduced, elapsed: 1.0 })).toMatchObject({ phase: 'hold', dots: 1 });
    const fade = { ...reduced, readyAt: 1.7, anchorAt: 1.7 };
    const mid = at({ ...fade, elapsed: 1.9 });
    expect(mid.phase).toBe('dissolve');
    expect(mid.dots).toBeCloseTo(0.5, 6);
    expect(mid.backdrop).toBeCloseTo(0.5, 6);
    expect(at({ ...fade, elapsed: 2.2 }).phase).toBe('done');
    for (let t = 0; t <= 3; t += 0.05) expect(at({ ...fade, elapsed: t }).phase).not.toBe('morph');
  });
});
