import type { Tabs } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabDrag } from '../navigation/tabDrag';

import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';
import { Glass } from './Glass';

export type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Altura da cápsula da barra de abas. */
export const TAB_BAR_HEIGHT = 56;

/** Distância da cápsula até a borda de baixo da tela. */
function tabBarBottom(insetBottom: number): number {
  return Math.max(insetBottom, tokens.space.md);
}

/** Espaço que uma tela de aba reserva no fim, para o conteúdo não ficar debaixo da barra. */
export function tabBarSpace(insetBottom: number): number {
  return TAB_BAR_HEIGHT + tabBarBottom(insetBottom) + tokens.space.lg;
}

/**
 * A pílula que marca a aba aberta, numa barra de `barWidth` pontos com
 * `count` abas: a largura dela e quanto ela anda de uma aba para a seguinte.
 */
export function pillFrame(barWidth: number, count: number): { width: number; step: number } {
  if (!(barWidth > 0) || count < 1) return { width: 0, step: 0 };
  const inner = barWidth - 2 * tokens.border - 2 * tokens.space.xs;
  const width = Math.max(0, (inner - tokens.space.xs * (count - 1)) / count);
  return { width, step: width + tokens.space.xs };
}

/** Barra de abas flutuante: uma cápsula de vidro sobre o conteúdo, afastada das bordas. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  // Dentro das abas, a pílula desliza entre elas e acompanha o dedo (`TabSwipe`); fora delas, cada aba pinta o próprio fundo.
  const drag = useTabDrag();
  const [barWidth, setBarWidth] = useState(0);
  const frame = pillFrame(barWidth, state.routes.length);
  const sliding = drag !== null && frame.width > 0;

  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom: tabBarBottom(insets.bottom) }]}>
      <Glass testID="tab-bar" style={styles.bar} accessibilityRole="tablist" onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}>
        {sliding ? <Pill position={drag.position} width={frame.width} step={frame.step} /> : null}
        {state.routes.map((route, index) => {
          const selected = state.index === index;
          const label = descriptors[route.key]?.options.title ?? route.name;

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.item, selected && !sliding && styles.selected, pressed && !selected && styles.pressed]}
            >
              <AppText variant="label" uppercase muted={!selected}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </Glass>
    </View>
  );
}

/** A pílula da aba aberta: anda com `position` (o índice da aba, fracionário durante o arrasto e a troca). */
function Pill({ position, width, step }: { position: SharedValue<number>; width: number; step: number }) {
  const styles = useStyles();
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: position.value * step }] }));
  return <Animated.View testID="tab-pill" pointerEvents="none" style={[styles.pill, { width }, style]} />;
}

const useStyles = themedStyles((theme) => ({
  dock: { position: 'absolute', left: tokens.space.lg, right: tokens.space.lg, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    maxWidth: 520,
    height: TAB_BAR_HEIGHT,
    padding: tokens.space.xs,
    gap: tokens.space.xs,
    borderRadius: tokens.radii.pill,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: tokens.radii.pill },
  selected: { backgroundColor: theme.colors.surfaceStrong },
  pill: {
    position: 'absolute',
    top: tokens.space.xs,
    bottom: tokens.space.xs,
    left: tokens.space.xs,
    borderRadius: tokens.radii.pill,
    backgroundColor: theme.colors.surfaceStrong,
  },
  pressed: { backgroundColor: theme.colors.surface },
}));
