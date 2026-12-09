/**
 * A troca automática de veículo do mostruário: de tempos em tempos, o próximo.
 * Só com a cena em foco, à vista e o app aberto; o toque continua trocando e
 * recomeça a contagem.
 */
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Tempo que cada veículo fica na tela antes de dar lugar ao próximo. */
export const AUTO_ADVANCE_MS = 7000;

export interface AutoAdvanceConditions {
  /** A tela Cardex é a que está aberta. */
  focused: boolean;
  /** A cena está à vista (a página não foi rolada para além dela e nada a cobre). */
  visible: boolean;
  /** O app está em primeiro plano. */
  appActive: boolean;
  /** "Reduzir movimento" ligado no aparelho: nada se mexe sozinho. */
  reducedMotion: boolean;
  /** Quantos veículos o ciclo tem. */
  count: number;
}

export function autoAdvanceEnabled({ focused, visible, appActive, reducedMotion, count }: AutoAdvanceConditions): boolean {
  return focused && visible && appActive && !reducedMotion && count > 1;
}

/**
 * Chama `advance` uma vez, `intervalMs` depois de `step` mudar (ou de `enabled`
 * ligar). Como cada troca muda `step`, a contagem recomeça a cada veículo,
 * venha a troca do intervalo ou de um toque.
 */
export function useAutoAdvance(enabled: boolean, step: number, advance: () => void, intervalMs: number = AUTO_ADVANCE_MS): void {
  const latest = useRef(advance);
  useEffect(() => {
    latest.current = advance;
  });

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => latest.current(), intervalMs);
    return () => clearTimeout(timer);
  }, [enabled, step, intervalMs]);
}

const isActive = (status: string | null | undefined) => status !== 'background' && status !== 'inactive';

/** true enquanto o app está em primeiro plano. */
export function useAppActive(): boolean {
  const [active, setActive] = useState(() => isActive(AppState.currentState));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => setActive(isActive(status)));
    return () => subscription.remove();
  }, []);
  return active;
}
