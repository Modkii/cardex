import { ActivityIndicator, Pressable } from 'react-native';

import { themedStyles, useTheme } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'solid' | 'outline';
  /** Grande: o botão principal de uma tela (ex.: CAPTURAR na tela Cardex). */
  size?: 'regular' | 'large';
}

export function Button({ label, onPress, disabled = false, loading = false, variant = 'solid', size = 'regular' }: ButtonProps) {
  const theme = useTheme();
  const styles = useStyles();
  const inactive = disabled || loading;
  const solid = variant === 'solid';
  const large = size === 'large';
  const foreground = solid ? theme.colors.onSolid : theme.colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        large && styles.large,
        solid ? styles.solid : styles.outline,
        pressed && (solid ? styles.solidPressed : styles.outlinePressed),
        inactive && styles.inactive,
      ]}
    >
      <AppText variant={large ? 'lead' : 'label'} uppercase style={[{ color: foreground }, large && styles.largeLabel]}>
        {label}
      </AppText>
      {loading ? <ActivityIndicator size="small" color={foreground} /> : null}
    </Pressable>
  );
}

const useStyles = themedStyles((theme) => ({
  base: {
    minHeight: 48,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.md,
    borderWidth: tokens.border,
    borderRadius: tokens.radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  large: { minHeight: 64, borderRadius: tokens.radii.lg },
  largeLabel: { letterSpacing: 2.4 },
  solid: { backgroundColor: theme.colors.solid, borderColor: theme.colors.solid },
  // Contorno: vidro claro com borda fina, no lugar da caixa de borda branca.
  outline: { backgroundColor: theme.colors.surface, borderColor: theme.colors.hairline },
  solidPressed: { backgroundColor: theme.colors.solidPressed, borderColor: theme.colors.solidPressed },
  outlinePressed: { backgroundColor: theme.colors.surfaceStrong },
  inactive: { opacity: 0.5 },
}));
