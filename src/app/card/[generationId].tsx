import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { getGenerationRef } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { RarityBadge } from '@/components/RarityBadge';
import { Screen } from '@/components/Screen';
import { photoSource } from '@/data/photoSource';
import { formatDate, formatSpecs, seedFromId } from '@/domain/format';
import { Suminagashi } from '@/ink/Suminagashi';
import { useCardexData } from '@/state/useCardexData';
import { themedStyles } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

const SOURCE_LABEL = { camera: 'Câmera', gallery: 'Galeria' } as const;

export default function CardScreen() {
  const router = useRouter();
  const styles = useStyles();
  const { generationId } = useLocalSearchParams<{ generationId: string }>();
  const { catalog, sightings } = useCardexData();
  const { width } = useWindowDimensions();
  const ref = generationId ? getGenerationRef(catalog, generationId) : undefined;

  if (!ref) {
    return (
      <Screen eyebrow="Card" onBack={() => router.back()}>
        <AppText>Carro não encontrado no catálogo</AppText>
      </Screen>
    );
  }

  const { brand, model, generation } = ref;
  const captures = sightings.filter((s) => s.generationId === generation.id);
  const latest = captures[0];
  const latestPhoto = latest ? photoSource(latest.photoUri) : null;
  const hero = width - tokens.space.lg * 2;
  const photo = Math.round(hero * 0.6);
  const specs = formatSpecs(generation.specs);

  return (
    <Screen eyebrow={`${brand.name} · ${model.name}`} title={generation.name} scroll onBack={() => router.back()}>
      <View style={[styles.hero, { width: hero, height: hero }]}>
        {latest ? (
          <>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Suminagashi rarity={generation.rarity} width={hero} height={hero} animated seed={seedFromId(generation.id)} />
            </View>
            {latestPhoto ? (
              <Image
                source={latestPhoto}
                style={[styles.photo, { width: photo, height: photo }]}
                contentFit="cover"
                accessibilityLabel={`Foto de ${generation.name}`}
              />
            ) : (
              <View style={[styles.photo, styles.noPhoto, { width: photo, height: photo }]}>
                <AppText variant="caption" muted>
                  Foto indisponível
                </AppText>
              </View>
            )}
          </>
        ) : (
          <AppText variant="display" muted>
            ???
          </AppText>
        )}
      </View>

      <View style={styles.meta}>
        <AppText variant="caption" muted>
          {generation.years}
        </AppText>
        <RarityBadge rarity={generation.rarity} muted={!latest} />
        <AppText variant="caption">{`Visto ${captures.length}x`}</AppText>
      </View>

      {specs.length > 0 ? (
        <View style={styles.table}>
          {specs.map((line) => (
            <View key={line.label} style={styles.specRow}>
              <AppText variant="caption" muted>
                {line.label}
              </AppText>
              <AppText weight="medium">{line.value}</AppText>
            </View>
          ))}
        </View>
      ) : null}

      {generation.fact ? <AppText>{generation.fact}</AppText> : null}

      <View style={styles.section}>
        <AppText variant="label" uppercase muted>
          Capturas
        </AppText>
        {captures.length === 0 ? (
          <AppText variant="caption" muted>
            Você ainda não viu este carro.
          </AppText>
        ) : (
          captures.map((s) => (
            <View key={s.id} style={styles.capture}>
              <Image
                source={photoSource(s.photoUri)}
                style={styles.thumb}
                contentFit="cover"
                accessibilityLabel={`Captura de ${formatDate(s.takenAt)}`}
              />
              <View style={styles.captureText}>
                <AppText>{formatDate(s.takenAt)}</AppText>
                <AppText variant="caption" muted>
                  {SOURCE_LABEL[s.source]}
                </AppText>
              </View>
            </View>
          ))
        )}
      </View>
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  hero: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radii.lg,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
    overflow: 'hidden',
  },
  photo: {
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.block,
  },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space.md },
  table: { borderTopWidth: tokens.border, borderTopColor: theme.colors.hairline },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: tokens.space.md,
    paddingVertical: tokens.space.sm,
    borderBottomWidth: tokens.border,
    borderBottomColor: theme.colors.hairline,
  },
  section: { gap: tokens.space.sm },
  capture: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    paddingVertical: tokens.space.xs,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.block,
  },
  captureText: { flex: 1, gap: 2 },
}));
