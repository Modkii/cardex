import { useRoute } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { dragLook } from './swipeRule';
import { useTabDrag, type TabDrag } from './tabDrag';

/**
 * A página de uma aba: segue o dedo quando é ela que está sendo arrastada
 * (`TabSwipe`), sumindo e encolhendo um pouco. Fora das abas (testes, telas
 * por cima), só mostra o conteúdo.
 */
export function TabPage({ children }: { children: ReactNode }) {
  const drag = useTabDrag();
  if (drag === null) return <>{children}</>;
  return <DraggedPage drag={drag}>{children}</DraggedPage>;
}

function DraggedPage({ drag, children }: { drag: TabDrag; children: ReactNode }) {
  const name = useRoute().name;
  const { width } = useWindowDimensions();
  const style = useAnimatedStyle(() => {
    const offset = drag.route.value === name ? drag.offset.value : 0;
    const look = dragLook(offset, width);
    return { opacity: look.opacity, transform: [{ translateX: offset }, { scale: look.scale }] };
  });
  return <Animated.View style={[styles.fill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
