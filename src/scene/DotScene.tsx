/**
 * A cena de pontos do topo da tela Cardex (spec, seção 10).
 *
 * Um veículo feito de 5.000 pontos sobre anéis de suminagashi em perspectiva,
 * com a tinta do portfólio no céu, atrás dele. Um toque desfaz o veículo e os
 * mesmos pontos formam o próximo do ciclo; sem toque, a troca acontece sozinha
 * a cada alguns segundos (`useAutoAdvance.ts`), enquanto a cena está à vista.
 *
 * O desenho é do Skia, numa cena de 390 × 330 escalada pela largura. De trás
 * para a frente: a tinta do céu (`InkField`), que some no fundo antes do chão;
 * o chão, um shader (`groundShader.ts`) num canvas; e, em outro canvas, a
 * silhueta do carro na cor do fundo, que esconde a tinta que passa atrás dele,
 * e os pontos, um Atlas (um sprite de ponto e uma transformação por ponto). O
 * JS só cuida do tempo: um worklet avança o relógio do chão a cada quadro e,
 * durante a troca, recalcula a posição dos pontos (`morph.ts`) e regrava as
 * transformações no lugar.
 */
import {
  Atlas,
  BlendColor,
  Canvas,
  Fill,
  FilterMode,
  Group,
  Image,
  MipmapMode,
  Shader,
  Skia,
  notifyChange,
  type SkImage,
  type SkRSXform,
  type SkRect,
  type SkRuntimeEffect,
} from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { InkField } from '@/ink/InkField';
import { themedStyles, useTheme } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

import { SCENE_DATA } from './data';
import { GROUND_SKSL, groundUniforms, inkRgb } from './groundShader';
import { MORPH_SECONDS, morphStep, planMorph, silhouetteOpacity } from './morph';
import { DOT_COUNT, DOT_RADIUS, SKY, sceneLayout, skyLayout } from './sceneConfig';
import { autoAdvanceEnabled, useAppActive, useAutoAdvance } from './useAutoAdvance';
import { loadVehicles, nextIndex, positionLabel, type LoadedVehicle } from './vehicles';

/** O maior ponto tem tamanho 1,12; o sprite é desenhado com folga para ele. */
const MAX_DOT_SIZE = 1.2;
const ATLAS_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
/** A tinta do céu é o destaque da cena: um pouco mais visível que a de fundo das telas. */
const SKY_INK_BOOST = 0.15;
/** Quanto tempo a gota que o toque adianta leva para abrir. */
const SURGE_MS = 1800;

let vehiclesCache: LoadedVehicle[] | undefined;

/** Os veículos com pontos gerados. Dados fora do combinado deixam a cena vazia, sem derrubar a tela. */
function sceneVehicles(): LoadedVehicle[] {
  if (vehiclesCache !== undefined) return vehiclesCache;
  let loaded: LoadedVehicle[] = [];
  try {
    loaded = loadVehicles(SCENE_DATA);
  } catch (error) {
    console.warn(error instanceof Error ? error.message : 'Cena: dados inválidos.');
  }
  vehiclesCache = loaded;
  return loaded;
}

let effectCache: SkRuntimeEffect | null | undefined;

/** Compila o shader do chão uma vez por sessão; null se o aparelho recusar. */
function groundEffect(): SkRuntimeEffect | null {
  if (effectCache === undefined) {
    effectCache = Skia.RuntimeEffect.Make(GROUND_SKSL);
    if (effectCache === null) console.warn('Cena: o shader do chão não compilou neste aparelho.');
  }
  return effectCache;
}

interface DotResources {
  sprite: SkImage;
  /** O mesmo retângulo do sprite, uma vez por ponto. */
  sprites: SkRect[];
  transforms: SkRSXform[];
  /** Escala do sprite para um ponto de tamanho 1, e o meio do sprite. */
  unit: number;
  half: number;
}

/**
 * O sprite do ponto (um círculo na cor do texto do tema, do tamanho do maior
 * ponto em pixels do aparelho, para não borrar) e as transformações iniciais,
 * já no primeiro veículo. Null se o Skia não der a superfície.
 */
function createDotResources(dots: number[], pixelsPerUnit: number, color: string): DotResources | null {
  const radius = Math.max(2, DOT_RADIUS * MAX_DOT_SIZE * pixelsPerUnit);
  const size = Math.ceil(radius * 2) + 2;
  const surface = Skia.Surface.Make(size, size);
  if (surface === null) return null;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  surface.getCanvas().drawCircle(size / 2, size / 2, radius, paint);
  surface.flush();
  const sprite = surface.makeImageSnapshot();

  const unit = DOT_RADIUS / radius;
  const half = size / 2;
  const rect = Skia.XYWHRect(0, 0, size, size);
  const sprites: SkRect[] = new Array<SkRect>(DOT_COUNT).fill(rect);
  const transforms: SkRSXform[] = [];
  for (let i = 0; i < DOT_COUNT; i++) {
    const k = dots[i * 3 + 2] * unit;
    transforms.push(Skia.RSXform(k, 0, dots[i * 3] - k * half, dots[i * 3 + 1] - k * half));
  }
  return { sprite, sprites, transforms, unit, half };
}

function decodeSilhouette(png: string): SkImage | null {
  try {
    return Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(png));
  } catch {
    return null;
  }
}

/** Pedido de troca que o toque (ou o intervalo) deixa para o worklet atender no quadro seguinte. */
interface MorphRequest {
  id: number;
  index: number;
  x: number;
  y: number;
  phases: number[];
}

export interface DotSceneProps {
  width: number;
  /** false quando a cena saiu da vista (página rolada, painel por cima): pausa o movimento e a troca automática. */
  visible?: boolean;
}

export function DotScene({ width, visible = true }: DotSceneProps) {
  const vehicles = sceneVehicles();
  const theme = useTheme();
  if (vehicles.length === 0 || width <= 0) return null;
  // O sprite dos pontos é pintado uma vez, na cor do tema: trocar de tema monta a cena de novo.
  return <SceneCanvas key={theme.name} vehicles={vehicles} width={width} visible={visible} />;
}

function SceneCanvas({ vehicles, width, visible }: { vehicles: LoadedVehicle[]; width: number; visible: boolean }) {
  const theme = useTheme();
  const styles = useStyles();
  const layout = sceneLayout(width);
  const sky = skyLayout(width);
  const focused = useIsFocused();
  const appActive = useAppActive();
  const reducedMotion = useReducedMotion();
  /** A cena está na tela, na frente do usuário. */
  const showing = focused && visible && appActive;
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState(0);

  // Criados uma vez: o sprite, as transformações e as silhuetas.
  const [pixelsPerUnit] = useState(() => layout.scale * PixelRatio.get());
  const [resources] = useState(() => createDotResources(vehicles[0].dots, pixelsPerUnit, theme.colors.text));
  const [silhouettes] = useState(() => vehicles.map((vehicle) => decodeSilhouette(vehicle.silhouette.png)));
  const effect = groundEffect();

  // Tudo o que o worklet lê e escreve a cada quadro mora em shared values, para os
  // arrays grandes irem para a thread de UI uma vez só.
  const [buffers] = useState(() => ({
    layouts: vehicles.map((vehicle) => vehicle.dots),
    from: vehicles[0].dots.slice(),
    current: vehicles[0].dots.slice(),
    ctrl: new Array<number>(DOT_COUNT * 2).fill(0),
    delay: new Array<number>(DOT_COUNT).fill(0),
    transforms: resources?.transforms ?? [],
  }));
  const layouts = useSharedValue(buffers.layouts);
  const from = useSharedValue(buffers.from);
  const current = useSharedValue(buffers.current);
  const ctrl = useSharedValue(buffers.ctrl);
  const delay = useSharedValue(buffers.delay);
  const transforms = useSharedValue<SkRSXform[]>(buffers.transforms);
  const request = useSharedValue<MorphRequest>({ id: 0, index: 0, x: 0, y: 0, phases: [0, 0, 0, 0] });
  const handled = useSharedValue(0);
  const target = useSharedValue(0);
  /** Segundos desde o começo da troca; negativo quando não há troca. */
  const morphElapsed = useSharedValue(-1);
  const progress = useSharedValue(1);
  const seconds = useSharedValue(0);
  const surge = useSharedValue(0);
  const requestCount = useRef(0);

  const unit = resources?.unit ?? 0;
  const half = resources?.half ?? 0;
  const frame = useFrameCallback((info) => {
    // O relógio é somado quadro a quadro para continuar de onde parou quando a tela volta ao foco.
    const step = Math.min(0.1, (info.timeSincePreviousFrame ?? 0) / 1000);
    if (!reducedMotion) seconds.value += step;

    const pending = request.value;
    if (pending.id !== handled.value) {
      handled.value = pending.id;
      const start = from.value;
      const live = current.value;
      for (let i = 0; i < DOT_COUNT * 3; i++) start[i] = live[i];
      target.value = pending.index;
      planMorph(start, layouts.value[pending.index], DOT_COUNT, pending.x, pending.y, pending.phases, ctrl.value, delay.value);
      morphElapsed.value = 0;
    } else if (morphElapsed.value >= 0) {
      morphElapsed.value += step;
    }

    if (morphElapsed.value >= 0) {
      // Com "reduzir movimento" ligado no aparelho, o veículo troca de uma vez.
      const p = reducedMotion ? 1 : Math.min(1, morphElapsed.value / MORPH_SECONDS);
      const live = current.value;
      morphStep(p, from.value, layouts.value[target.value], ctrl.value, delay.value, DOT_COUNT, live);
      const forms = transforms.value;
      for (let i = 0; i < forms.length; i++) {
        const k = live[i * 3 + 2] * unit;
        forms[i].set(k, 0, live[i * 3] - k * half, live[i * 3 + 1] - k * half);
      }
      notifyChange(transforms);
      progress.value = p;
      if (p >= 1) morphElapsed.value = -1;
    }
  }, true);

  useEffect(() => {
    frame.setActive(showing);
  }, [showing, frame]);

  const pixel = 1 / pixelsPerUnit;
  const ink = useMemo(() => inkRgb(theme.colors.ink), [theme.colors.ink]);
  const uniforms = useDerivedValue(() => groundUniforms(seconds.value, surge.value, pixel, ink));
  const previousOpacity = useDerivedValue(() => silhouetteOpacity(progress.value).previous);
  const currentOpacity = useDerivedValue(() => silhouetteOpacity(progress.value).current);

  const vehicle = vehicles[index];

  function handlePress(event?: GestureResponderEvent) {
    // Com a cena pausada o worklet não atenderia o pedido: o rótulo mudaria e os pontos, não.
    if (!showing) return;
    const next = nextIndex(index, vehicles.length);
    if (next === index) return;
    // O toque chega em pontos da tela; a cena pensa em 390 × 330.
    const x = (event?.nativeEvent?.locationX ?? layout.width / 2) / layout.scale;
    const y = (event?.nativeEvent?.locationY ?? layout.height / 2) / layout.scale;
    requestCount.current += 1;
    progress.value = 0;
    request.value = {
      id: requestCount.current,
      index: next,
      x,
      y,
      phases: [Math.random() * 6.2832, Math.random() * 6.2832, Math.random() * 6.2832, Math.random() * 6.2832],
    };
    // Cada troca adianta uma gota no chão.
    if (!reducedMotion) {
      surge.value = withTiming(requestCount.current, { duration: SURGE_MS, easing: Easing.out(Easing.cubic) });
    }
    setPrevious(index);
    setIndex(next);
  }

  // Sem toque, o próximo veículo entra sozinho; cada troca (do toque ou do intervalo) recomeça a contagem.
  const autoAdvance = autoAdvanceEnabled({ focused, visible, appActive, reducedMotion, count: vehicles.length });
  useAutoAdvance(autoAdvance, index, () => handlePress());

  const previousImage = previous !== index ? silhouettes[previous] : null;
  const currentImage = silhouettes[index];
  const previousBox = vehicles[previous].silhouette;
  const currentBox = vehicle.silhouette;

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${vehicle.name}, ${vehicle.classLabel}. Trocar de veículo.`}
      style={[styles.scene, { width: layout.width, height: layout.height }]}
    >
      {/* O céu: a tinta do portfólio, que some no fundo antes de chegar ao chão. */}
      <View style={[styles.sky, { width: sky.width, height: sky.height }]} pointerEvents="none">
        <InkField
          width={sky.width}
          height={sky.height}
          seed={SKY.seed}
          active={showing}
          scale={sky.inkScale}
          heroAt={SKY.heroAt}
          opacity={theme.inkOpacity + SKY_INK_BOOST}
        />
        <LinearGradient
          colors={[theme.colors.bg, theme.colors.bgClear]}
          style={[styles.skyTop, { height: sky.height * SKY.topFade }]}
          pointerEvents="none"
        />
        <LinearGradient
          colors={[theme.colors.bgClear, theme.colors.bg]}
          style={[styles.skyFade, { top: sky.height * SKY.fadeFrom }]}
          pointerEvents="none"
        />
      </View>
      {/* Dois canvases: o chão é redesenhado a cada quadro; o carro, só durante a troca. */}
      {effect !== null ? (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Group transform={[{ scale: layout.scale }]}>
            <Fill>
              <Shader source={effect} uniforms={uniforms} />
            </Fill>
          </Group>
        </Canvas>
      ) : null}
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={[{ scale: layout.scale }]}>
          {previousImage ? (
            <Image
              image={previousImage}
              x={previousBox.x}
              y={previousBox.y}
              width={previousBox.width}
              height={previousBox.height}
              fit="fill"
              opacity={previousOpacity}
            >
              <BlendColor color={theme.colors.bg} mode="srcIn" />
            </Image>
          ) : null}
          {currentImage ? (
            <Image
              image={currentImage}
              x={currentBox.x}
              y={currentBox.y}
              width={currentBox.width}
              height={currentBox.height}
              fit="fill"
              opacity={previous !== index ? currentOpacity : 1}
            >
              {/* O recorte é gravado em preto; aqui ele toma a cor do fundo do tema. */}
              <BlendColor color={theme.colors.bg} mode="srcIn" />
            </Image>
          ) : null}
          {resources !== null ? (
            <Atlas image={resources.sprite} sprites={resources.sprites} transforms={transforms} sampling={ATLAS_SAMPLING} />
          ) : null}
        </Group>
      </Canvas>
      <View style={styles.label} pointerEvents="none">
        <View style={styles.name}>
          <AppText variant="label" uppercase numberOfLines={1}>
            {vehicle.name}
          </AppText>
          <AppText variant="label" uppercase muted numberOfLines={1}>
            {vehicle.classLabel}
          </AppText>
        </View>
        <AppText variant="label" uppercase muted>
          {positionLabel(index, vehicles.length)}
        </AppText>
      </View>
    </Pressable>
  );
}

const useStyles = themedStyles((theme) => ({
  scene: { backgroundColor: theme.colors.bg },
  sky: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  skyTop: { position: 'absolute', left: 0, right: 0, top: 0 },
  skyFade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  label: {
    position: 'absolute',
    left: tokens.space.lg,
    right: tokens.space.lg,
    bottom: tokens.space.md,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: tokens.space.md,
  },
  name: { flexShrink: 1 },
}));
