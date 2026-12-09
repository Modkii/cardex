import { useEffect } from 'react';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

/**
 * O relógio do balanço da tinta, na thread de interface: segundos de balanço,
 * somados só enquanto `moving`, em passos de `frameMs` (o balanço é lento, e
 * menos quadros poupam bateria). Numa pausa ele para onde estava, para a tinta
 * não pular de volta para a posição sem balanço.
 */
export function useSwayClock(moving: boolean, frameMs: number): SharedValue<number> {
  const clock = useSharedValue(0);
  const pending = useSharedValue(0);
  const frame = useFrameCallback((info) => {
    pending.value += Math.min(info.timeSincePreviousFrame ?? 0, 100);
    if (pending.value >= frameMs) {
      clock.value += pending.value / 1000;
      pending.value = 0;
    }
  }, moving);
  useEffect(() => {
    frame.setActive(moving);
  }, [frame, moving]);
  return clock;
}
