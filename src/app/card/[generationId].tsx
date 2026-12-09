import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { getGenerationRef } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RarityBadge } from '@/components/RarityBadge';
import { Screen } from '@/components/Screen';
import { DeleteCaptureConfirm } from '@/components/DeleteCaptureConfirm';
import { PhotoViewer } from '@/components/PhotoViewer';
import { Sheet } from '@/components/Sheet';
import { photoSource } from '@/data/photoSource';
import { DeleteRefusedError } from '@/data/SightingsRepository';
import type { Sighting } from '@/domain/types';
import { formatDate, formatSpecs, seedFromId } from '@/domain/format';
import { Suminagashi } from '@/ink/Suminagashi';
import { useSightings } from '@/state/SightingsContext';
import { useCardexData } from '@/state/useCardexData';
import { themedStyles } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

const SOURCE_LABEL = { camera: 'Câmera', gallery: 'Galeria' } as const;

export default function CardScreen() {
  const router = useRouter();
  const styles = useStyles();
  // `notice`: o aviso de XP, só quando o card abre logo depois de registrar (spec, 12.4).
  const { generationId, notice } = useLocalSearchParams<{ generationId: string; notice?: string }>();
  const { catalog, sightings } = useCardexData();
  const { remove } = useSightings();
  const { width } = useWindowDimensions();
  // A captura aberta em tamanho maior, e a que o botão "Deletar foto" do fim do card vai apagar.
  const [viewing, setViewing] = useState<Sighting | null>(null);
  const [toDelete, setToDelete] = useState<Sighting | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const [deleteDetail, setDeleteDetail] = useState<string | null>(null);
  // Apagar uma captura aqui deixa o aviso de XP desatualizado: ele some.
  const [noticeHidden, setNoticeHidden] = useState(false);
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

  function openPhoto(sighting: Sighting) {
    setDeleteMessage(null);
    setViewing(sighting);
  }

  function askDelete(sighting: Sighting) {
    setDeleteMessage(null);
    setToDelete(sighting);
  }

  function closeDelete() {
    if (!deleting) setToDelete(null);
  }

  async function deleteCapture(sighting: Sighting) {
    setDeleting(true);
    setDeleteMessage(null);
    setDeleteDetail(null);
    try {
      await remove(sighting.id);
      setNoticeHidden(true);
      setToDelete(null);
      setViewing(null);
    } catch (error) {
      setDeleteMessage(
        error instanceof DeleteRefusedError
          ? 'O Supabase ainda não deixa apagar capturas: falta rodar o SQL de permissão no painel.'
          : 'Não foi possível deletar a foto. Verifique a conexão e tente de novo.',
      );
      // No Expo Go, o erro técnico aparece embaixo do aviso: sem ele, uma recusa do banco parecia falta de rede.
      if (__DEV__ && !(error instanceof DeleteRefusedError)) setDeleteDetail(error instanceof Error ? error.message : String(error));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Screen eyebrow={`${brand.name} · ${model.name}`} title={generation.name} scroll onBack={() => router.back()}>
      {notice && !noticeHidden ? (
        <View style={styles.notice} accessibilityRole="alert">
          {notice.split(/\r?\n/).map((line) => (
            <AppText key={line} variant="caption">
              {line}
            </AppText>
          ))}
        </View>
      ) : null}
      <Pressable
        style={[styles.hero, { width: hero, height: hero }]}
        disabled={!latest}
        onPress={latest ? () => openPhoto(latest) : undefined}
        accessibilityRole={latest ? 'button' : undefined}
        accessibilityLabel={latest ? 'Abrir a foto' : undefined}
      >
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
      </Pressable>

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
            <Pressable
              key={s.id}
              style={({ pressed }) => [styles.capture, pressed && styles.pressed]}
              onPress={() => openPhoto(s)}
              accessibilityRole="button"
              accessibilityLabel={`Abrir a captura de ${formatDate(s.takenAt)}`}
            >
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
            </Pressable>
          ))
        )}
      </View>

      {latest ? <Button label="Deletar foto" variant="outline" onPress={() => askDelete(latest)} /> : null}

      <Sheet visible={toDelete !== null} title={toDelete ? `Captura de ${formatDate(toDelete.takenAt)}` : ''} onClose={closeDelete}>
        <DeleteCaptureConfirm
          only={captures.length === 1}
          deleting={deleting}
          message={deleteMessage}
          detail={deleteDetail}
          onCancel={closeDelete}
          onConfirm={() => {
            if (toDelete) void deleteCapture(toDelete);
          }}
        />
      </Sheet>

      <PhotoViewer
        sighting={viewing}
        name={generation.name}
        only={captures.length === 1}
        deleting={deleting}
        deleteMessage={deleteMessage}
        deleteDetail={deleteDetail}
        onClose={() => setViewing(null)}
        onDelete={(sighting) => void deleteCapture(sighting)}
      />
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  notice: {
    gap: tokens.space.xs,
    padding: tokens.space.md,
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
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
  pressed: { opacity: 0.6 },
}));
