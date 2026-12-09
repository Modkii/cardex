import { usePathname, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';

import { SWIPE, TAB_PATHS, swipeTarget, tabIndex } from './swipeRule';

/**
 * Envolve as abas: deslizar o dedo para os lados abre a aba vizinha, com a
 * mesma transição do toque na barra. O gesto só vale quando o dedo anda mais
 * para o lado do que para cima ou para baixo, então a rolagem das telas
 * continua como era.
 */
export function TabSwipe({ children }: { children: ReactNode }) {
  const router = useRouter();
  const index = tabIndex(usePathname());

  const pan = usePanGesture({
    activeOffsetX: [-SWIPE.activate, SWIPE.activate],
    failOffsetY: [-SWIPE.fail, SWIPE.fail],
    maxPointers: 1,
    // A troca de aba é do router, que vive na thread do JS.
    runOnJS: true,
    onDeactivate: (event) => {
      if (event.canceled) return;
      const next = swipeTarget(index, TAB_PATHS.length, event.translationX, event.velocityX);
      const path = TAB_PATHS[next];
      if (next !== index && path !== undefined) router.navigate(path);
    },
  });

  return (
    <GestureHandlerRootView style={styles.fill}>
      <GestureDetector gesture={pan}>
        <View style={styles.fill} collapsable={false}>
          {children}
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
