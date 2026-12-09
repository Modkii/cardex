import { Pressable, View } from 'react-native';

import { formatProgress, type Progress } from '../progress/progress';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export const CARD_GAP = tokens.space.md;

/** Colunas da grade de cartões: duas no celular, mais em telas largas. */
export function cardColumns(screenWidth: number): number {
  if (screenWidth < 600) return 2;
  if (screenWidth < 900) return 3;
  return 4;
}

/** Lado do cartão para a largura da tela, descontando as margens e os vãos. */
export function cardSize(screenWidth: number): number {
  const columns = cardColumns(screenWidth);
  const available = screenWidth - tokens.space.lg * 2 - CARD_GAP * (columns - 1);
  return Math.max(0, Math.floor(available / columns));
}

export interface CatalogCardProps {
  title: string;
  progress: Progress;
  size: number;
  onPress: () => void;
}

/** Cartão quadrado de uma marca ou coleção: o nome em cima, o progresso embaixo. */
export function CatalogCard({ title, progress, size, onPress }: CatalogCardProps) {
  const styles = useStyles();
  const percent = Math.round(progress.ratio * 100);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        progress.total === 0 ? `${title}, sem carros` : `${title}, ${progress.captured} de ${progress.total} versões`
      }
      onPress={onPress}
      style={({ pressed }) => [styles.card, { width: size, height: size }, pressed && styles.pressed]}
    >
      <AppText variant="lead" numberOfLines={3}>
        {title}
      </AppText>
      <View style={styles.foot}>
        <AppText variant="label" muted={progress.captured === 0}>
          {formatProgress(progress)}
        </AppText>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${percent}%` }]} />
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = themedStyles((theme) => ({
  card: {
    justifyContent: 'space-between',
    padding: tokens.space.lg,
    borderRadius: tokens.radii.lg,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  pressed: { backgroundColor: theme.colors.surfaceStrong },
  foot: { gap: tokens.space.sm },
  track: { height: 2, borderRadius: 1, backgroundColor: theme.colors.hairline, overflow: 'hidden' },
  fill: { height: 2, backgroundColor: theme.colors.text },
}));
