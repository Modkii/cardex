import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { photoSource } from '../data/photoSource';
import { seedFromId } from '../domain/format';
import type { Generation } from '../domain/types';
import { Suminagashi } from '../ink/Suminagashi';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export interface GenerationTileProps {
  generation: Generation;
  captured: boolean;
  /** Foto mais recente desta versão (quando capturada). */
  photoUri: string | null;
  /** Tinta animada só nos quadros visíveis. */
  animated: boolean;
  onPress: () => void;
  size?: number;
  /** Esconde o nome quando ele já está no cabeçalho do modelo (ex.: F40 / F40). */
  showName?: boolean;
}

/** Quadro de uma versão na grade: capturada = miniatura sobre a tinta da raridade; senão "???" em cinza. */
export function GenerationTile({
  generation,
  captured,
  photoUri,
  animated,
  onPress,
  size = 160,
  showName = true,
}: GenerationTileProps) {
  const styles = useStyles();
  const photo = Math.round(size * 0.56);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width: size, height: size }, pressed && styles.pressed]}
    >
      {captured ? (
        <>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Suminagashi
              rarity={generation.rarity}
              width={size}
              height={size}
              animated={animated}
              seed={seedFromId(generation.id)}
            />
          </View>
          {photoUri ? (
            <Image
              source={photoSource(photoUri)}
              style={[styles.photo, { width: photo, height: photo }]}
              contentFit="cover"
              accessibilityLabel={`Foto de ${generation.name}`}
            />
          ) : null}
        </>
      ) : (
        <AppText variant="title" muted>
          ???
        </AppText>
      )}
      {showName ? (
        <View style={styles.caption} pointerEvents="none">
          <AppText variant="label" uppercase muted={!captured} numberOfLines={1}>
            {generation.name}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = themedStyles((theme) => ({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: tokens.radii.lg,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  pressed: { backgroundColor: theme.colors.surfaceStrong },
  photo: {
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.block,
  },
  caption: {
    position: 'absolute',
    left: tokens.space.md,
    right: tokens.space.md,
    bottom: tokens.space.md,
  },
}));
