import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

/** Barra de abas flutuante: uma cápsula de vidro sobre o conteúdo, afastada das bordas. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom: tabBarBottom(insets.bottom) }]}>
      <Glass style={styles.bar} accessibilityRole="tablist">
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
              style={({ pressed }) => [styles.item, selected && styles.selected, pressed && !selected && styles.pressed]}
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
  pressed: { backgroundColor: theme.colors.surface },
}));
