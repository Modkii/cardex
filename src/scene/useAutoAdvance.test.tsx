import { act, renderHook } from '@testing-library/react-native';

import { AUTO_ADVANCE_MS, autoAdvanceEnabled, useAutoAdvance } from './useAutoAdvance';

const on = { focused: true, visible: true, appActive: true, reducedMotion: false, count: 2 };

describe('autoAdvanceEnabled', () => {
  test('liga com a tela em foco, a cena à vista, o app aberto e mais de um veículo', () => {
    expect(autoAdvanceEnabled(on)).toBe(true);
  });

  test('desliga fora de foco, fora da vista, com o app em segundo plano ou com um veículo só', () => {
    expect(autoAdvanceEnabled({ ...on, focused: false })).toBe(false);
    expect(autoAdvanceEnabled({ ...on, visible: false })).toBe(false);
    expect(autoAdvanceEnabled({ ...on, appActive: false })).toBe(false);
    expect(autoAdvanceEnabled({ ...on, count: 1 })).toBe(false);
  });

  test('com "reduzir movimento" ligado no aparelho, nada troca sozinho', () => {
    expect(autoAdvanceEnabled({ ...on, reducedMotion: true })).toBe(false);
  });
});

describe('useAutoAdvance', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('o intervalo é de alguns segundos, para dar tempo de ver o veículo', () => {
    expect(AUTO_ADVANCE_MS).toBeGreaterThanOrEqual(5000);
    expect(AUTO_ADVANCE_MS).toBeLessThanOrEqual(12000);
  });

  test('avança uma vez depois do intervalo e só volta a contar quando o veículo muda', async () => {
    const advance = jest.fn();
    const view = await renderHook(({ step }: { step: number }) => useAutoAdvance(true, step, advance), {
      initialProps: { step: 0 },
    });
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS - 1);
    });
    expect(advance).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(advance).toHaveBeenCalledTimes(1);
    // Sem o veículo mudar (ex.: só há um), não fica chamando.
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS * 3);
    });
    expect(advance).toHaveBeenCalledTimes(1);
    await view.rerender({ step: 1 });
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS);
    });
    expect(advance).toHaveBeenCalledTimes(2);
  });

  test('uma troca manual recomeça a contagem (o toque não é seguido de uma troca automática)', async () => {
    const advance = jest.fn();
    const view = await renderHook(({ step }: { step: number }) => useAutoAdvance(true, step, advance), {
      initialProps: { step: 0 },
    });
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS - 100);
    });
    await view.rerender({ step: 1 });
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS - 100);
    });
    expect(advance).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(advance).toHaveBeenCalledTimes(1);
  });

  test('desligado não avança; ao religar, conta do zero', async () => {
    const advance = jest.fn();
    const view = await renderHook(({ enabled }: { enabled: boolean }) => useAutoAdvance(enabled, 0, advance), {
      initialProps: { enabled: false },
    });
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS * 2);
    });
    expect(advance).not.toHaveBeenCalled();
    await view.rerender({ enabled: true });
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS - 1);
    });
    expect(advance).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(advance).toHaveBeenCalledTimes(1);
  });

  test('chama sempre a função mais recente', async () => {
    const first = jest.fn();
    const second = jest.fn();
    const view = await renderHook(({ fn }: { fn: () => void }) => useAutoAdvance(true, 0, fn), { initialProps: { fn: first } });
    await view.rerender({ fn: second });
    await act(async () => {
      jest.advanceTimersByTime(AUTO_ADVANCE_MS);
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  test('ao desmontar, o que estava agendado não dispara', async () => {
    const advance = jest.fn();
    const view = await renderHook(() => useAutoAdvance(true, 0, advance));
    await view.unmount();
    jest.advanceTimersByTime(AUTO_ADVANCE_MS * 2);
    expect(advance).not.toHaveBeenCalled();
  });
});
