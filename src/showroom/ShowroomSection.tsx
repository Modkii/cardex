import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';

import { allGenerationRefs } from '../catalog/catalog';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Sheet, SheetAction } from '../components/Sheet';
import { photoSource } from '../data/photoSource';
import { rarityMeta } from '../domain/rarity';
import { useCardexData } from '../state/useCardexData';
import { useShowroom } from '../state/useShowroom';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { ShowroomGrid, type ShowroomCard } from './ShowroomGrid';
import { cardName, pickableCards, placeCard, removeCard, visibleShowroom } from './showroom';

type Panel = { index: number; mode: 'menu' | 'pick' };

const NO_CARDS = 'Você ainda não tem cards. Capture um carro para colocá-lo na showroom.';
const ALL_SHOWN = 'Todos os seus cards já estão na showroom.';

/**
 * A showroom da tela Cardex (spec, seção 11.2, item 18): o usuário escolhe o card de cada espaço.
 * Tocar num espaço vazio abre a lista dos seus cards; tocar num card abre o card; segurar um card
 * abre "Trocar por outro" e "Retirar da showroom". Um painel só, que troca de conteúdo: no iOS,
 * abrir um segundo painel enquanto o primeiro fecha não funciona.
 */
export function ShowroomSection() {
  const router = useRouter();
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const { catalog, captured, latestPhoto } = useCardexData();
  const showroom = useShowroom();
  const [panel, setPanel] = useState<Panel | null>(null);

  const refs = useMemo(() => new Map(allGenerationRefs(catalog).map((ref) => [ref.generation.id, ref])), [catalog]);
  const cardFor = useCallback(
    (id: string): ShowroomCard | null => {
      const ref = refs.get(id);
      if (!ref) return null;
      const meta = rarityMeta(ref.generation.rarity);
      return { id, name: cardName(ref), color: meta.colors[0], rarityLabel: meta.label, photoUri: latestPhoto.get(id) ?? null };
    },
    [refs, latestPhoto],
  );

  // Um card que o usuário não tem mais some da showroom; a próxima mudança guarda sem ele.
  const visible = useMemo(() => visibleShowroom(showroom.slots, captured), [showroom.slots, captured]);
  const cards = useMemo(() => visible.map((id) => (id === null ? null : cardFor(id))), [visible, cardFor]);
  // As capturas já vêm da mais nova para a mais antiga: os cards novos aparecem primeiro na lista.
  const owned = useMemo(() => [...latestPhoto.keys()].filter((id) => captured.has(id)), [latestPhoto, captured]);

  function press(index: number) {
    if (!showroom.ready) return;
    const id = visible[index];
    if (id !== null) router.push({ pathname: '/card/[generationId]', params: { generationId: id } });
    else setPanel({ index, mode: 'pick' });
  }

  function longPress(index: number) {
    if (!showroom.ready || visible[index] === null) return;
    setPanel({ index, mode: 'menu' });
  }

  function change(next: (index: number) => (string | null)[]) {
    if (panel === null) return;
    const slots = next(panel.index);
    setPanel(null);
    void showroom.save(slots);
  }

  const current = panel === null ? null : cards[panel.index];
  const title =
    panel === null ? '' : panel.mode === 'menu' ? (current?.name ?? '') : current ? `Trocar ${current.name}` : 'Escolher card';
  const choices = panel?.mode === 'pick' ? pickableCards(owned, visible).flatMap((id) => cardFor(id) ?? []) : [];

  return (
    <View style={styles.section}>
      <AppText variant="label" uppercase muted>
        Showroom
      </AppText>
      <ShowroomGrid cards={cards} disabled={!showroom.ready} onPress={press} onLongPress={longPress} />
      {showroom.error && !showroom.ready ? (
        <View style={styles.notice} accessibilityRole="alert">
          <AppText variant="caption">{showroom.error}</AppText>
          <Button label="Carregar de novo" variant="outline" onPress={showroom.reload} />
        </View>
      ) : showroom.error ? (
        <AppText variant="caption" accessibilityRole="alert">
          {showroom.error}
        </AppText>
      ) : null}
      <AppText variant="caption" muted>
        Toque num espaço vazio para expor um card. Segure um card para trocar ou retirar.
      </AppText>

      <Sheet visible={panel !== null} title={title} onClose={() => setPanel(null)}>
        {panel?.mode === 'menu' ? (
          <>
            <SheetAction
              title="Trocar por outro"
              detail="Escolha outro card para este espaço."
              onPress={() => setPanel({ index: panel.index, mode: 'pick' })}
            />
            <SheetAction
              title="Retirar da showroom"
              detail="O espaço fica vazio. O card continua na sua Cardex."
              onPress={() => change((index) => removeCard(visible, index))}
            />
          </>
        ) : panel?.mode === 'pick' ? (
          choices.length === 0 ? (
            <AppText variant="body" muted>
              {owned.length === 0 ? NO_CARDS : ALL_SHOWN}
            </AppText>
          ) : (
            <ScrollView style={{ maxHeight: height * 0.55 }} contentContainerStyle={styles.list}>
              {choices.map((card) => (
                <Pressable
                  key={card.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Escolher ${card.name}`}
                  onPress={() => change((index) => placeCard(visible, index, card.id))}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                >
                  <View style={[styles.thumb, { borderColor: card.color }]}>
                    {card.photoUri ? (
                      <Image source={photoSource(card.photoUri)} style={styles.thumbPhoto} contentFit="cover" />
                    ) : null}
                  </View>
                  <View style={styles.rowText}>
                    <AppText variant="body" numberOfLines={1}>
                      {card.name}
                    </AppText>
                    <AppText variant="caption" muted>
                      {card.rarityLabel}
                    </AppText>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          )
        ) : null}
      </Sheet>
    </View>
  );
}

const THUMB = 44;

const useStyles = themedStyles((theme) => ({
  section: { gap: tokens.space.md },
  notice: {
    gap: tokens.space.md,
    padding: tokens.space.lg,
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  list: { gap: tokens.space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    padding: tokens.space.sm,
    borderRadius: tokens.radii.md,
    backgroundColor: theme.colors.surface,
  },
  rowPressed: { backgroundColor: theme.colors.surfaceStrong },
  thumb: {
    width: THUMB,
    height: THUMB,
    overflow: 'hidden',
    borderRadius: tokens.radii.sm,
    borderWidth: 1.5,
    backgroundColor: theme.colors.bg,
  },
  thumbPhoto: { width: '100%', height: '100%' },
  rowText: { flex: 1, gap: 2 },
}));
