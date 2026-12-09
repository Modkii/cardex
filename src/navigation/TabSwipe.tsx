import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import {
  Easing,
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { FLOW, SWIPE, TAB_NAMES, TAB_PATHS, dragOffset, dragPosition, swipeTarget, tabIndex } from './swipeRule';
import { TabDragContext, type TabDrag } from './tabDrag';

/** O tempo da troca (`FLOW`), para a página que sai e para a pílula. */
const TIMING = { duration: FLOW.duration, easing: Easing.bezier(...FLOW.easing) };
/** A volta para o lugar quando o arrasto não chega a trocar: uma mola macia, sem quicar. */
const SPRING = { damping: 26, stiffness: 240, mass: 1, overshootClamping: true };
/** Folga, em ms, para a troca do navegador (que começa um pouco depois) terminar antes de a página escondida voltar ao lugar. */
const SETTLE = 160;

/**
 * Envolve as abas: deslizar o dedo para os lados abre a aba vizinha. A página
 * segue o dedo (na thread de interface, sem esperar o JavaScript) e, ao soltar,
 * continua no sentido dele enquanto a próxima entra pelo outro lado, com o
 * movimento da barra (`tabFlow.ts`). A pílula da barra desliza junto. O gesto
 * só vale quando o dedo anda mais para o lado do que para cima ou para baixo,
 * então a rolagem das telas continua como era.
 */
export function TabSwipe({ children }: { children: ReactNode }) {
  const router = useRouter();
  const index = tabIndex(usePathname());
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const count = TAB_PATHS.length;

  const offset = useSharedValue(0);
  const route = useSharedValue('');
  const position = useSharedValue(Math.max(0, index));
  /** A aba para onde a pílula está indo, para um arrasto e um toque não começarem a mesma ida duas vezes. */
  const target = useSharedValue(Math.max(0, index));
  const [drag] = useState<TabDrag>(() => ({ offset, route, position }));

  // A aba mudou (pelo dedo ou pela barra): a pílula desliza até ela.
  useEffect(() => {
    if (index < 0 || target.value === index) return;
    target.value = index;
    position.value = reduced ? index : withTiming(index, TIMING);
  }, [index, reduced, position, target]);

  function navigate(path: (typeof TAB_PATHS)[number]) {
    router.navigate(path);
  }

  const pan = usePanGesture({
    activeOffsetX: [-SWIPE.activate, SWIPE.activate],
    failOffsetY: [-SWIPE.fail, SWIPE.fail],
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      if (index < 0) return;
      cancelAnimation(offset);
      cancelAnimation(position);
      offset.value = 0;
      route.value = TAB_NAMES[index] ?? '';
    },
    onUpdate: (event) => {
      'worklet';
      if (reduced || index < 0) return;
      offset.value = dragOffset(event.translationX, index, count, width);
      position.value = dragPosition(event.translationX, index, count, width);
    },
    onDeactivate: (event) => {
      'worklet';
      if (index < 0) return;
      const next = swipeTarget(index, count, event.translationX, event.velocityX);
      const path = TAB_PATHS[next];
      if (event.canceled || next === index || path === undefined) {
        // Não chegou a trocar: a página e a pílula voltam para o lugar.
        offset.value = withSpring(0, SPRING);
        position.value = withSpring(index, SPRING);
        return;
      }
      target.value = next;
      position.value = reduced ? next : withTiming(next, TIMING);
      if (!reduced) {
        // A página que sai ainda anda um pouco no sentido do dedo enquanto some; depois volta ao lugar, já escondida.
        const carry = offset.value + Math.sign(event.translationX) * width * FLOW.carry;
        offset.value = withSequence(
          withTiming(carry, TIMING),
          withDelay(
            SETTLE,
            withTiming(0, { duration: 0 }, (finished) => {
              if (finished) route.value = '';
            }),
          ),
        );
      }
      scheduleOnRN(navigate, path);
    },
  });

  return (
    <TabDragContext.Provider value={drag}>
      <GestureHandlerRootView style={styles.fill}>
        <GestureDetector gesture={pan}>
          <View style={styles.fill} collapsable={false}>
            {children}
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </TabDragContext.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
