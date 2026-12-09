import { useMemo, useRef, useState } from 'react';
import { View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { CaptureSheet } from '@/capture/CaptureSheet';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { LiveInkBackdrop, type LiveInkHandle } from '@/ink/LiveInkBackdrop';
import { scrollVelocity, tapDropScale, type ScrollSample } from '@/ink/liveGestures';
import { INK_PLATES } from '@/ink/plates';
import { formatProgress, progressFor } from '@/progress/progress';
import { DotScene } from '@/scene/DotScene';
import { sceneLayout, sceneWindow } from '@/scene/sceneConfig';
import { ShowroomSection } from '@/showroom/ShowroomSection';
import { useCardexData } from '@/state/useCardexData';
import { themedStyles, useTheme } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

/** A tinta do mostruário é o destaque da cena: um pouco mais visível que a opacidade padrão do tema. */
const SHOWCASE_INK_BOOST = 0.15;

export default function CardexScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { catalog, captured, loading, error, reload } = useCardexData();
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
  // O alto da cena (céu vazio) fica escondido: tudo sobe e a página cabe sem rolar.
  const sceneShown = sceneWindow(width);
  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = event.nativeEvent.contentOffset.y;
    setSceneInView(offset < sceneShown.height);
    const sample: ScrollSample = { offset, at: event.timeStamp };
    const velocity = scrollVelocity(lastScroll.current, sample);
    lastScroll.current = sample;
    if (velocity !== null) ink.current?.scroll(velocity);
  }

  const allIds = useMemo(() => catalog.models.flatMap((m) => m.generations.map((g) => g.id)), [catalog]);
  const overall = progressFor(allIds, captured);
  // Sem nada carregado, "0 / N" seria mentira: ou ainda está carregando, ou a carga falhou.
  const nothingLoaded = captured.size === 0;
  const title = nothingLoaded && loading ? 'Carregando…' : nothingLoaded && error ? '—' : formatProgress(overall);

  return (
    <Screen
      eyebrow="Cardex · versões capturadas"
      title={title}
      scroll
      tabs
      bounce={false}
      onScroll={handleScroll}
      top={
        <>
          {/* O mostruário: a tinta ao vivo na caixa da cena, atrás do carro. As abas não têm tinta de fundo.
              A janela esconde o alto da cena; por dentro, a cena e a tinta continuam com o tamanho inteiro. */}
          <View testID="scene-window" style={{ height: sceneShown.height, overflow: 'hidden' }}>
            <View testID="scene-inner" style={{ marginTop: -sceneShown.cropTop }}>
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
      {/* Marcas e coleções ficam só na aba Coleção (o Gabriel pediu a tela inicial sem a lista). */}
      <ShowroomSection />
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  // Mais junto da cena e do progresso que antes (24 em cima, 8 embaixo), para a página caber sem rolar.
  hero: { paddingHorizontal: tokens.space.lg, paddingTop: tokens.space.sm },
  loadError: {
    gap: tokens.space.md,
    padding: tokens.space.lg,
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
}));
