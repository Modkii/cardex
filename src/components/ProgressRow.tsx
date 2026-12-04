import { Pressable, StyleSheet, View } from 'react-native';
import { formatProgress, type Progress } from '../progress/progress';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export interface ProgressRowProps {
  title: string;
  progress: Progress;
  onPress: () => void;
}

/** Linha da Cardex: nome, "capturados / total" e barra branca sobre a trilha cinza. */
export function ProgressRow({ title, progress, onPress }: ProgressRowProps) {
  const percent = Math.round(progress.ratio * 100);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.line}>
        <AppText variant="lead" numberOfLines={1} style={styles.title}>
          {title}
        </AppText>
        <AppText variant="label" muted={progress.total === 0}>
          {formatProgress(progress)}
        </AppText>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: progress.total, now: progress.captured }}
      >
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.lg,
    gap: tokens.space.md,
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
  pressed: { backgroundColor: tokens.colors.block },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space.md },
  title: { flex: 1 },
  track: { height: 2, backgroundColor: tokens.colors.block },
  fill: { height: 2, backgroundColor: tokens.colors.text },
});
