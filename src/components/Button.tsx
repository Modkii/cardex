import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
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
  const inactive = disabled || loading;
  const solid = variant === 'solid';
  const foreground = solid ? tokens.colors.bg : tokens.colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === 'large' && styles.large,
        solid ? styles.solid : styles.outline,
        pressed && (solid ? styles.solidPressed : styles.outlinePressed),
        inactive && styles.inactive,
      ]}
    >
      <AppText variant={size === 'large' ? 'lead' : 'label'} uppercase style={[{ color: foreground }, size === 'large' && styles.largeLabel]}>
        {label}
      </AppText>
      {loading ? <ActivityIndicator size="small" color={foreground} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.md,
    borderWidth: tokens.border,
    borderColor: tokens.colors.line,
    borderRadius: tokens.radius,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  large: { minHeight: 64 },
  largeLabel: { letterSpacing: 2.4 },
  solid: { backgroundColor: tokens.colors.text },
  outline: { backgroundColor: tokens.colors.bg },
  solidPressed: { backgroundColor: tokens.colors.muted, borderColor: tokens.colors.muted },
  outlinePressed: { backgroundColor: tokens.colors.block },
  inactive: { opacity: 0.5 },
});
