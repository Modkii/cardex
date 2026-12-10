import { useMemo, useState } from 'react';
import { View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { CaptureSheet } from '@/capture/CaptureSheet';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useOpening } from '@/opening/OpeningProvider';
import { formatProgress, progressFor } from '@/progress/progress';
import { DotScene } from '@/scene/DotScene';
import { sceneWindow } from '@/scene/sceneConfig';
import { ShowroomSection } from '@/showroom/ShowroomSection';
import { useCardexData } from '@/state/useCardexData';
import { themedStyles } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

export default function CardexScreen() {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { catalog, captured, loading, error, reload } = useCardexData();
  const [capturing, setCapturing] = useState(false);
  const [sceneInView, setSceneInView] = useState(true);
  // Ao abrir o app, a abertura forma a logo por cima e entrega os pontos no One:1 desta cena (spec, seção 13).
  const { opening, firstVehicleId } = useOpening();

  // A cena só se mexe e troca de veículo sozinha enquanto algum pedaço dela está na tela.
  // (Com um pedaço à vista ela ainda recebe toques, então não pode estar pausada.)
  // O alto da cena (um pedaço do céu) fica escondido: tudo sobe e a página cabe sem rolar.
  const sceneShown = sceneWindow(width);
  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setSceneInView(event.nativeEvent.contentOffset.y < sceneShown.height);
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
          {/* O mostruário: o carro de pontos sobre as ondas do chão, com os pontos do céu em cima (spec, seção 10).
              Um toque troca o veículo; ele troca sozinho de tempos em tempos. Sem tinta suminagashi aqui.
              A janela esconde o alto da cena; por dentro, a cena continua com o tamanho inteiro. */}
          <View testID="scene-window" style={{ height: sceneShown.height, overflow: 'hidden' }}>
            <View testID="scene-inner" style={{ marginTop: -sceneShown.cropTop }}>
              <DotScene
                width={width}
                visible={sceneInView && !capturing}
                firstVehicleId={firstVehicleId}
                dotsHidden={opening}
                autoAdvance={!opening}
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
