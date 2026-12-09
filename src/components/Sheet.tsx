import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';
import { Glass } from './Glass';

export interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Painel que sobe de baixo, por cima da tela. Tocar fora fecha. */
export function Sheet({ visible, title, onClose, children }: SheetProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {/* Com um campo de texto no painel (o nome no perfil), o painel sobe junto com o teclado. */}
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={[StyleSheet.absoluteFill, styles.scrim]} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" />
        {/* O sistema desliga o deslize sozinho quando "reduzir movimento" está ligado. */}
        <Animated.View entering={SlideInDown.duration(260)} style={[styles.dock, { paddingBottom: Math.max(insets.bottom, tokens.space.md) }]}>
          <Glass style={styles.panel} accessibilityViewIsModal>
            <View style={styles.grabber} />
            <AppText variant="label" uppercase muted>
              {title}
            </AppText>
            {children}
          </Glass>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export interface SheetActionProps {
  title: string;
  detail?: string;
  onPress: () => void;
  disabled?: boolean;
}

/** Uma opção do painel: título, uma linha de explicação e a área de toque inteira. */
export function SheetAction({ title, detail, onPress, disabled = false }: SheetActionProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.actionPressed, disabled && styles.actionDisabled]}
    >
      <AppText variant="lead">{title}</AppText>
      {detail ? (
        <AppText variant="caption" muted>
          {detail}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const useStyles = themedStyles((theme) => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: theme.colors.scrim },
  dock: { paddingHorizontal: tokens.space.md },
  panel: { padding: tokens.space.lg, gap: tokens.space.md },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: tokens.radii.pill,
    backgroundColor: theme.colors.hairline,
  },
  action: {
    minHeight: 64,
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.md,
    borderRadius: tokens.radii.md,
    backgroundColor: theme.colors.surface,
  },
  actionPressed: { backgroundColor: theme.colors.surfaceStrong },
  actionDisabled: { opacity: 0.5 },
}));
