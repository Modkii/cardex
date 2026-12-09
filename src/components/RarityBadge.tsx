import MaskedViewImport from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { rarityMeta } from '../domain/rarity';
import type { Rarity } from '../domain/types';
import { useTheme } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

// A tipagem de classe do masked-view não é aceita como elemento JSX pelos tipos do React 19; o componente em si funciona.
const MaskedView = MaskedViewImport as unknown as ComponentType<{ maskElement: ReactElement; children: ReactNode }>;

/** Cor da máscara do degradê: só a opacidade importa, o degradê dá a cor. */
const MASK = '#FFFFFF';

export interface RarityBadgeProps {
  rarity: Rarity;
  /** Cinza e sem degradê, para versões ainda não capturadas (sem cor). */
  muted?: boolean;
}

/** Selo com o nome da raridade em caixa alta, na cor dela. O Mítico (multicolor) vem em degradê. */
export function RarityBadge({ rarity, muted = false }: RarityBadgeProps) {
  const theme = useTheme();
  const meta = rarityMeta(rarity);
  if (muted) return <Badge label={meta.label} color={theme.colors.muted} />;
  const [first = theme.colors.text, second, ...rest] = meta.colors;

  if (second === undefined) return <Badge label={meta.label} color={first} />;

  return (
    <MaskedView maskElement={<Badge label={meta.label} color={MASK} />}>
      <LinearGradient colors={[first, second, ...rest]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
        {/* Cópia invisível só para dar ao degradê o tamanho do selo. */}
        <View aria-hidden style={styles.sizer}>
          <Badge label={meta.label} color={MASK} />
        </View>
      </LinearGradient>
    </MaskedView>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <AppText variant="label" uppercase style={{ color }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: tokens.space.sm,
    paddingVertical: tokens.space.xs,
    borderWidth: tokens.border,
    borderRadius: tokens.radii.sm,
  },
  sizer: { opacity: 0 },
});
