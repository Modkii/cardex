import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import type { BrandLogo } from '../catalog/brandLogos';
import { formatProgress, type Progress } from '../progress/progress';
import { themedStyles, useTheme } from '../theme/theme';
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

/** Parte da área disponível que um logotipo ocupa quando cabe: o resto fica de respiro. */
const LOGO_AREA = 0.5;
/** Altura máxima do logotipo, em relação ao lado do cartão: o resto é do nome e do progresso. */
const LOGO_HEIGHT = 0.42;

/**
 * Tamanho do logotipo no cartão. Todos ocupam a mesma área, para um escudo alto
 * não parecer maior que um nome comprido; o que não cabe encolhe até caber.
 */
export function logoSize(aspect: number, maxWidth: number, maxHeight: number): { width: number; height: number } {
  const area = maxWidth * maxHeight * LOGO_AREA;
  const width = Math.sqrt(area * aspect);
  const height = Math.sqrt(area / aspect);
  const shrink = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.round(width * shrink), height: Math.round(height * shrink) };
}

export interface CatalogCardProps {
  title: string;
  /** Logotipo da marca. Sem ele (as coleções), o nome fica grande, no lugar do logotipo. */
  logo?: BrandLogo;
  progress: Progress;
  size: number;
  onPress: () => void;
}

/**
 * Cartão quadrado de uma marca ou coleção. A marca mostra o logotipo no meio, em
 * cinza, com o nome pequeno embaixo; a coleção mostra o nome grande em cima. O
 * progresso fica sempre no pé.
 */
export function CatalogCard({ title, logo, progress, size, onPress }: CatalogCardProps) {
  const styles = useStyles();
  const theme = useTheme();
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
      {logo ? (
        <View style={styles.logoBox}>
          <Image
            source={logo.source}
            style={logoSize(logo.aspect, size - tokens.space.lg * 2, Math.round(size * LOGO_HEIGHT))}
            contentFit="contain"
            tintColor={theme.colors.logo}
            accessible={false}
            testID="catalog-card-logo"
          />
        </View>
      ) : (
        <AppText variant="lead" numberOfLines={3}>
          {title}
        </AppText>
      )}
      <View style={styles.foot}>
        {logo ? (
          <AppText weight="medium" numberOfLines={1}>
            {title}
          </AppText>
        ) : null}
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
  logoBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  foot: { gap: tokens.space.sm },
  track: { height: 2, borderRadius: 1, backgroundColor: theme.colors.hairline, overflow: 'hidden' },
  fill: { height: 2, backgroundColor: theme.colors.text },
}));
