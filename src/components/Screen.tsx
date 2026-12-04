import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export interface ScreenProps {
  /** Rótulo pequeno em caixa alta acima do título (ex.: "CARDEX"). */
  eyebrow?: string;
  title?: string;
  /** Conteúdo rola quando true; senão ocupa a tela com flex. */
  scroll?: boolean;
  /** Sem padding lateral, para grades que encostam nas bordas. */
  bleed?: boolean;
  children: ReactNode;
}

export function Screen({ eyebrow, title, scroll = false, bleed = false, children }: ScreenProps) {
  const header =
    eyebrow || title ? (
      <View style={styles.header}>
        {eyebrow ? (
          <AppText variant="label" uppercase muted>
            {eyebrow}
          </AppText>
        ) : null}
        {title ? <AppText variant="display">{title}</AppText> : null}
      </View>
    ) : null;

  const body = <View style={[styles.body, bleed && styles.bleed]}>{children}</View>;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {header}
          {body}
        </ScrollView>
      ) : (
        <View style={styles.fill}>
          {header}
          {body}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: tokens.colors.bg },
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  header: {
    paddingHorizontal: tokens.space.lg,
    paddingTop: tokens.space.lg,
    paddingBottom: tokens.space.md,
    gap: tokens.space.xs,
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
  body: { flex: 1, padding: tokens.space.lg, gap: tokens.space.lg },
  bleed: { paddingHorizontal: 0 },
});
