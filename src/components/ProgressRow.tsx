import { Pressable, View } from 'react-native';

import { formatProgress, type Progress } from '../progress/progress';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export interface ProgressRowProps {
  title: string;
  progress: Progress;
  onPress: () => void;
}

/** Linha da Cardex: nome, "capturados / total" e a barra de progresso, num cartão de vidro. */
export function ProgressRow({ title, progress, onPress }: ProgressRowProps) {
  const styles = useStyles();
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

const useStyles = themedStyles((theme) => ({
  row: {
    padding: tokens.space.lg,
    gap: tokens.space.md,
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  pressed: { backgroundColor: theme.colors.surfaceStrong },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space.md },
  title: { flex: 1 },
  track: { height: 2, borderRadius: 1, backgroundColor: theme.colors.hairline, overflow: 'hidden' },
  fill: { height: 2, backgroundColor: theme.colors.text },
}));
