import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { CaptureSheet } from '@/capture/CaptureSheet';
import { getBrands, getGenerationsForBrand, getGenerationsForCollection } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { BadgeSlots } from '@/components/BadgeSlots';
import { Button } from '@/components/Button';
import { ProgressRow } from '@/components/ProgressRow';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { LiveInkBackdrop, type LiveInkHandle } from '@/ink/LiveInkBackdrop';
import { scrollVelocity, tapDropScale, type ScrollSample } from '@/ink/liveGestures';
import { INK_PLATES } from '@/ink/plates';
import { formatProgress, progressFor } from '@/progress/progress';
import { DotScene } from '@/scene/DotScene';
import { sceneLayout } from '@/scene/sceneConfig';
import { useCardexData } from '@/state/useCardexData';
import { themedStyles, useTheme } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

type Tab = 'brands' | 'collections';

/** A tinta do mostruário é o destaque da cena: um pouco mais visível que a opacidade padrão do tema. */
const SHOWCASE_INK_BOOST = 0.15;

const TABS: readonly { key: Tab; label: string }[] = [
  { key: 'brands', label: 'Marcas' },
  { key: 'collections', label: 'Coleções' },
];

export default function CardexScreen() {
  const router = useRouter();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { catalog, captured, loading, error, reload } = useCardexData();
  const [tab, setTab] = useState<Tab>('brands');
  const [capturing, setCapturing] = useState(false);
  const [sceneInView, setSceneInView] = useState(true);
  // A tinta só começa depois do primeiro quadro do carro (`DotScene` avisa).
  const [carShown, setCarShown] = useState(false);
  const ink = useRef<LiveInkHandle>(null);
  const lastScroll = useRef<ScrollSample | null>(null);

  // A cena só se mexe e troca de veículo sozinha enquanto algum pedaço dela está na tela.
  // (Com um pedaço à vista ela ainda recebe toques, então não pode estar pausada.)
  // A rolagem também mexe na água do mostruário, como no portfólio.
  const sceneHeight = sceneLayout(width).height;
  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = event.nativeEvent.contentOffset.y;
    setSceneInView(offset < sceneHeight);
    const sample: ScrollSample = { offset, at: event.timeStamp };
    const velocity = scrollVelocity(lastScroll.current, sample);
    lastScroll.current = sample;
    if (velocity !== null) ink.current?.scroll(velocity);
  }

  const allIds = useMemo(() => catalog.models.flatMap((m) => m.generations.map((g) => g.id)), [catalog]);
  const overall = progressFor(allIds, captured);
  // Coleção sem carros não tem como ser completada, então não tem badge.
  const badgeCollections = useMemo(
    () => catalog.collections.filter((c) => getGenerationsForCollection(catalog, c.id).length > 0),
    [catalog],
  );
  // Sem nada carregado, "0 / N" seria mentira: ou ainda está carregando, ou a carga falhou.
  const nothingLoaded = captured.size === 0;
  const title = nothingLoaded && loading ? 'Carregando…' : nothingLoaded && error ? '—' : formatProgress(overall);

  return (
    <Screen
      eyebrow="Cardex · versões capturadas"
      title={title}
      scroll
      tabs
      onScroll={handleScroll}
      top={
        <>
          {/* O mostruário: a tinta ao vivo na caixa da cena, atrás do carro. As abas não têm tinta de fundo. */}
          <View>
            <LiveInkBackdrop
              plate={INK_PLATES.mostruario}
              width={width}
              height={sceneHeight}
              start={carShown}
              visible={sceneInView && !capturing}
              opacity={theme.inkOpacity + SHOWCASE_INK_BOOST}
              ref={ink}
            />
            {/* Cena de pontos: um toque troca o veículo e solta uma gota na tinta; ela troca sozinha de tempos em tempos (spec, seção 10). */}
            <DotScene
              width={width}
              visible={sceneInView && !capturing}
              onDrop={(x, y) => ink.current?.drop(x, y, tapDropScale(Math.random()))}
              onShown={() => setCarShown(true)}
            />
          </View>
          <View style={styles.hero}>
            <Button label="Capturar" size="large" onPress={() => setCapturing(true)} />
          </View>
          <CaptureSheet visible={capturing} onClose={() => setCapturing(false)} />
        </>
      }
    >
      {error ? (
        <View style={styles.loadError} accessibilityRole="alert">
          <AppText variant="caption">Não foi possível carregar suas capturas. Verifique a conexão.</AppText>
          <Button label="Tentar de novo" variant="outline" onPress={() => void reload()} loading={loading} />
        </View>
      ) : null}
      <View style={styles.badges}>
        <AppText variant="label" uppercase muted>
          Badges
        </AppText>
        <BadgeSlots collections={badgeCollections} />
        <AppText variant="caption" muted>
          Os badges de coleção completa vão aparecer aqui.
        </AppText>
      </View>
      <Segmented options={TABS} value={tab} onChange={setTab} />

      <View style={styles.list}>
        {tab === 'brands'
          ? getBrands(catalog).map((brand) => (
              <ProgressRow
                key={brand.id}
                title={brand.name}
                progress={progressFor(
                  getGenerationsForBrand(catalog, brand.id).map((g) => g.id),
                  captured,
                )}
                onPress={() => router.push({ pathname: '/brand/[id]', params: { id: brand.id } })}
              />
            ))
          : catalog.collections.map((collection) => (
              <ProgressRow
                key={collection.id}
                title={collection.name}
                progress={progressFor(
                  getGenerationsForCollection(catalog, collection.id).map((g) => g.id),
                  captured,
                )}
                onPress={() => router.push({ pathname: '/collection/[id]', params: { id: collection.id } })}
              />
            ))}
      </View>
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  hero: { paddingHorizontal: tokens.space.lg, paddingTop: tokens.space.xl, paddingBottom: tokens.space.sm },
  badges: { gap: tokens.space.md },
  loadError: {
    gap: tokens.space.md,
    padding: tokens.space.lg,
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  list: { gap: tokens.space.sm },
}));
