import { BlurView } from 'expo-blur';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { themedStyles, useTheme } from '../theme/theme';
import { tokens } from '../theme/tokens';

/** Força do desfoque (1 a 100). Baixa de propósito: o vidro é sutil, não fosco. */
export const GLASS_BLUR = 36;

/**
 * Superfície de vidro: o material dos painéis e da barra de abas. Desfoca o
 * que está atrás, cobre com um véu translúcido do tema e fecha com uma borda
 * fina. É o único lugar que decide como o vidro é feito (spec, seção 11.3).
 */
export function Glass({ style, children, ...rest }: ViewProps) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View {...rest} style={[styles.glass, style]}>
      <BlurView tint={theme.blurTint} intensity={GLASS_BLUR} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.veil]} pointerEvents="none" />
      {children}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  glass: {
    overflow: 'hidden',
    borderRadius: tokens.radii.lg,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
  },
  veil: { backgroundColor: theme.colors.glass },
}));
