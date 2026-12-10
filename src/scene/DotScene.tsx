/**
 * A cena de pontos do topo da tela Cardex (spec, seção 10).
 *
 * Um veículo feito de 5.000 pontos sobre ondas de pontos no chão, com pontos
 * soltos no céu, em cima dele. Um toque desfaz o veículo e os mesmos pontos
 * formam o próximo do ciclo; sem toque, a troca acontece sozinha a cada alguns
 * segundos (`useAutoAdvance.ts`), enquanto a cena está à vista. A cada troca o
 * chão e o céu reagem: uma gota a mais cai no chão e empurra as ondas para
 * fora, e uma onda sai do carro e passa pelos pontos do céu.
 *
 * O desenho é do Skia, numa cena de 390 × 330 escalada pela largura, em dois
 * canvases. Atrás, o chão e o céu, um shader só (`groundShader.ts`), redesenhado
 * a cada quadro. Na frente, a silhueta do carro na cor do fundo, que esconde as
 * ondas e os pontos que passam atrás dele, e os pontos do carro, um Atlas (um
 * sprite de ponto e uma transformação por ponto); este só muda durante a troca.
 * O JS só cuida do tempo: um worklet avança o relógio do chão a cada quadro e,
 * durante a troca, recalcula a posição dos pontos (`morph.ts`) e regrava as
 * transformações no lugar. Na troca, alguns pontos a mais se soltam do carro,
 * vão um pouco para fora e somem (`sparks.ts`), num segundo Atlas.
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
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, View, type GestureResponderEvent, type HostInstance } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

import { SCENE_DATA } from './data';
import { useSceneAnchor } from './sceneAnchor';
import { GROUND_SKSL, groundUniforms, inkRgb } from './groundShader';
import { MORPH_SECONDS, morphStep, planMorph, silhouetteOpacity } from './morph';
import { DOT_COUNT, DOT_RADIUS, sceneLayout } from './sceneConfig';
import { SPARK_COUNT, SPARK_STRIDE, planSparks, sparkStep } from './sparks';
import { autoAdvanceEnabled, useAppActive, useAutoAdvance } from './useAutoAdvance';
import { loadVehicles, nextInOrder, shuffledOrder, vehicleIndex, type LoadedVehicle } from './vehicles';

/** O maior ponto tem tamanho 1,12; o sprite é desenhado com folga para ele. */
const MAX_DOT_SIZE = 1.2;
const ATLAS_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
/** Quanto dura o empurrão que a gota de cada troca dá nas ondas do chão. */
const SURGE_MS = 1800;

let effectCache: SkRuntimeEffect | null | undefined;

/** O shader do chão e do céu, compilado uma vez. Se o aparelho recusar, a cena fica só com o carro. */
function groundEffect(): SkRuntimeEffect | null {
  if (effectCache === undefined) {
    effectCache = Skia.RuntimeEffect.Make(GROUND_SKSL);
    if (effectCache === null) console.warn('Cena: o shader do chão não compilou neste aparelho.');
  }
  return effectCache;
}

let vehiclesCache: LoadedVehicle[] | undefined;

/** Os veículos com pontos gerados. Dados fora do combinado deixam a cena vazia, sem derrubar a tela. */
export function sceneVehicles(): LoadedVehicle[] {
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

interface DotResources {
  sprite: SkImage;
  /** O mesmo retângulo do sprite, uma vez por ponto. */
  sprites: SkRect[];
  transforms: SkRSXform[];
  /** O mesmo para os pontos soltos da troca; começam com tamanho 0 (invisíveis). */
  sparkSprites: SkRect[];
  sparkTransforms: SkRSXform[];
  /** Escala do sprite para um ponto de tamanho 1, e o meio do sprite. */
  unit: number;
  half: number;
}

/**
 * O sprite do ponto (um círculo na cor do texto do tema, do tamanho do maior
 * ponto em pixels do aparelho, para não borrar) e as transformações iniciais,
 * já no primeiro veículo. Null se o Skia não der a superfície.
 */
function createDotResources(dots: Float32Array, pixelsPerUnit: number, color: string): DotResources | null {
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
  const sparkSprites: SkRect[] = new Array<SkRect>(SPARK_COUNT).fill(rect);
  const sparkTransforms: SkRSXform[] = [];
  for (let k = 0; k < SPARK_COUNT; k++) sparkTransforms.push(Skia.RSXform(0, 0, 0, 0));
  return { sprite, sprites, transforms, sparkSprites, sparkTransforms, unit, half };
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
  /** Abre neste veículo (a abertura do app abre no One:1); desconhecido ou ausente, num sorteado. */
  firstVehicleId?: string;
  /** Não desenha os pontos do carro (a abertura desenha os dela por cima); o chão, o céu e a silhueta continuam. */
  dotsHidden?: boolean;
  /** false segura a troca, do intervalo e do toque, enquanto a abertura está por cima. */
  autoAdvance?: boolean;
}

export function DotScene({ width, visible = true, firstVehicleId, dotsHidden = false, autoAdvance = true }: DotSceneProps) {
  const vehicles = sceneVehicles();
  const theme = useTheme();
  if (vehicles.length === 0 || width <= 0) return null;
  // O sprite dos pontos é pintado uma vez, na cor do tema: trocar de tema monta a cena de novo.
  return (
    <SceneCanvas
      key={theme.name}
      vehicles={vehicles}
      width={width}
      visible={visible}
      firstVehicleId={firstVehicleId}
      dotsHidden={dotsHidden}
      allowSwap={autoAdvance}
    />
  );
}

interface SceneCanvasProps {
  vehicles: LoadedVehicle[];
  width: number;
  visible: boolean;
  firstVehicleId: string | undefined;
  dotsHidden: boolean;
  allowSwap: boolean;
}

/** Uma ordem sorteada; com `firstId` conhecido, ele vai para a frente e o resto segue sorteado. */
function openingOrder(vehicles: readonly LoadedVehicle[], firstId: string | undefined): readonly number[] {
  const order = shuffledOrder(vehicles.length);
  const forced = firstId !== undefined ? vehicleIndex(vehicles, firstId) : undefined;
  if (forced === undefined) return order;
  return [forced, ...order.filter((i) => i !== forced)];
}

function SceneCanvas({ vehicles, width, visible, firstVehicleId, dotsHidden, allowSwap }: SceneCanvasProps) {
  const theme = useTheme();
  const layout = sceneLayout(width);
  const focused = useIsFocused();
  const appActive = useAppActive();
  const reducedMotion = useReducedMotion();
  /** A cena está na tela, na frente do usuário. */
  const showing = focused && visible && appActive;
  // A ordem dos carros é sorteada a cada vez que a cena abre e a cada rodada (pedido do Gabriel, 2026-12-09).
  const [round, setRound] = useState(() => ({ order: openingOrder(vehicles, firstVehicleId), position: 0 }));
  const index = round.order[round.position] ?? 0;
  const [first] = useState(index);
  const [previous, setPrevious] = useState(first);

  // Criados uma vez: o shader do chão, o sprite, as transformações e as silhuetas.
  const effect = groundEffect();
  const [pixelsPerUnit] = useState(() => layout.scale * PixelRatio.get());
  const [resources] = useState(() => createDotResources(vehicles[first].dots, pixelsPerUnit, theme.colors.text));
  const [silhouettes] = useState(() => vehicles.map((vehicle) => decodeSilhouette(vehicle.silhouette.png)));

  // Tudo o que o worklet lê e escreve a cada quadro mora em shared values, para os
  // arrays grandes irem para a thread de UI uma vez só. São Float32Array: cada um
  // vai como um bloco de memória, e não número a número (com 14 veículos, seriam
  // mais de 250 mil números atrasando o primeiro quadro do carro).
  const [buffers] = useState(() => ({
    layouts: vehicles.map((vehicle) => vehicle.dots),
    from: vehicles[first].dots.slice(),
    current: vehicles[first].dots.slice(),
    ctrl: new Float32Array(DOT_COUNT * 2),
    delay: new Float32Array(DOT_COUNT),
    transforms: resources?.transforms ?? [],
    sparkPlan: new Float32Array(SPARK_COUNT * SPARK_STRIDE),
    sparkLive: new Float32Array(SPARK_COUNT * 3),
    sparkTransforms: resources?.sparkTransforms ?? [],
  }));
  const layouts = useSharedValue(buffers.layouts);
  const from = useSharedValue(buffers.from);
  const current = useSharedValue(buffers.current);
  const ctrl = useSharedValue(buffers.ctrl);
  const delay = useSharedValue(buffers.delay);
  const transforms = useSharedValue<SkRSXform[]>(buffers.transforms);
  const sparkPlan = useSharedValue(buffers.sparkPlan);
  const sparkLive = useSharedValue(buffers.sparkLive);
  const sparkTransforms = useSharedValue<SkRSXform[]>(buffers.sparkTransforms);
  const request = useSharedValue<MorphRequest>({ id: 0, index: 0, x: 0, y: 0, phases: [0, 0, 0, 0] });
  const handled = useSharedValue(0);
  const target = useSharedValue(first);
  /** Segundos desde o começo da troca; negativo quando não há troca. */
  const morphElapsed = useSharedValue(-1);
  /** A troca em curso, de 0 a 1; 1 em repouso. Também é a onda que passa pelos pontos do céu. */
  const progress = useSharedValue(1);
  /** O relógio do chão e do céu, em segundos; só anda com a cena à vista. */
  const seconds = useSharedValue(0);
  /** Gotas que as trocas adiantaram no chão. */
  const surge = useSharedValue(0);
  const requestCount = useRef(0);

  const unit = resources?.unit ?? 0;
  const half = resources?.half ?? 0;
  const frame = useFrameCallback((info) => {
    const step = Math.min(0.1, (info.timeSincePreviousFrame ?? 0) / 1000);
    // Com "reduzir movimento" ligado no aparelho, o chão e o céu ficam parados.
    if (!reducedMotion) seconds.value += step;

    const pending = request.value;
    if (pending.id !== handled.value) {
      handled.value = pending.id;
      const start = from.value;
      const live = current.value;
      for (let i = 0; i < DOT_COUNT * 3; i++) start[i] = live[i];
      target.value = pending.index;
      planMorph(start, layouts.value[pending.index], DOT_COUNT, pending.x, pending.y, pending.phases, ctrl.value, delay.value);
      if (!reducedMotion) planSparks(start, delay.value, DOT_COUNT, pending.phases, sparkPlan.value);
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
      // Os pontos soltos: aparecem quando o ponto do carro sai e somem antes do fim da troca.
      if (!reducedMotion) {
        sparkStep(morphElapsed.value, sparkPlan.value, sparkLive.value);
        const spark = sparkLive.value;
        const sparkForms = sparkTransforms.value;
        for (let k = 0; k < sparkForms.length; k++) {
          const size = spark[k * 3 + 2] * unit;
          sparkForms[k].set(size, 0, spark[k * 3] - size * half, spark[k * 3 + 1] - size * half);
        }
        notifyChange(sparkTransforms);
      }
      progress.value = p;
      if (p >= 1) morphElapsed.value = -1;
    }
  }, true);

  useEffect(() => {
    frame.setActive(showing);
  }, [showing, frame]);

  const pixel = 1 / pixelsPerUnit;
  const ink = useMemo(() => inkRgb(theme.colors.ink), [theme.colors.ink]);
  const uniforms = useDerivedValue(() => groundUniforms(seconds.value, surge.value, progress.value, pixel, ink));

  const previousOpacity = useDerivedValue(() => silhouetteOpacity(progress.value).previous);
  const currentOpacity = useDerivedValue(() => silhouetteOpacity(progress.value).current);

  const vehicle = vehicles[index];

  function handlePress(event?: GestureResponderEvent) {
    // Com a cena pausada o worklet não atenderia o pedido: o rótulo mudaria e os pontos, não.
    // Com a abertura por cima, o carro fica parado até ela entregar os pontos.
    if (!showing || !allowSwap) return;
    const upcoming = nextInOrder(round.order, round.position, (avoidFirst) =>
      shuffledOrder(vehicles.length, Math.random, avoidFirst),
    );
    const next = upcoming.order[upcoming.position];
    if (next === undefined || next === index) return;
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
    // Cada troca, do toque ou automática, adianta uma gota no chão. (A onda do céu é o próprio `progress`.)
    if (!reducedMotion) {
      surge.value = withTiming(requestCount.current, { duration: SURGE_MS, easing: Easing.out(Easing.cubic) });
    }
    setPrevious(index);
    setRound(upcoming);
  }

  // Sem toque, o próximo veículo entra sozinho; cada troca (do toque ou do intervalo) recomeça a contagem.
  const autoAdvance = allowSwap && autoAdvanceEnabled({ focused, visible, appActive, reducedMotion, count: vehicles.length });
  useAutoAdvance(autoAdvance, index, () => handlePress());

  const previousImage = previous !== index ? silhouettes[previous] : null;
  const currentImage = silhouettes[index];
  const previousBox = vehicles[previous].silhouette;
  const currentBox = vehicle.silhouette;

  // A abertura precisa saber onde a cena está na tela para entregar os pontos da logo no lugar do carro.
  const { report } = useSceneAnchor();
  const pressable = useRef<HostInstance>(null);
  function handleLayout() {
    pressable.current?.measureInWindow((x, y) => {
      if (Number.isFinite(x) && Number.isFinite(y)) report({ x, y, scale: layout.scale });
    });
  }
  // Se o que está acima da cena muda de tamanho (a área segura chegando depois do primeiro
  // layout), a cena anda sem receber outro onLayout: enquanto a abertura espera, ela mede de novo.
  const measureAgain = useRef(handleLayout);
  useEffect(() => {
    measureAgain.current = handleLayout;
  });
  useEffect(() => {
    if (!dotsHidden) return;
    const timers = [400, 1200].map((ms) => setTimeout(() => measureAgain.current(), ms));
    return () => timers.forEach(clearTimeout);
  }, [dotsHidden]);

  return (
    <Pressable
      ref={pressable}
      onLayout={handleLayout}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${vehicle.name}, ${vehicle.classLabel}. Trocar de veículo.`}
      style={{ width: layout.width, height: layout.height }}
    >
      {/* Dois canvases: o chão e o céu são redesenhados a cada quadro; o carro, só durante a troca. */}
      {effect !== null ? (
        <Canvas testID="scene-ground" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Group transform={[{ scale: layout.scale }]}>
            <Fill>
              <Shader source={effect} uniforms={uniforms} />
            </Fill>
          </Group>
        </Canvas>
      ) : null}
      {/* O carro: a silhueta na cor do fundo, que esconde o chão e o céu atrás dele, e os pontos. */}
      <Canvas testID="scene-car" style={StyleSheet.absoluteFill} pointerEvents="none">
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
          {resources !== null && !dotsHidden ? (
            <Atlas image={resources.sprite} sprites={resources.sprites} transforms={transforms} sampling={ATLAS_SAMPLING} />
          ) : null}
          {resources !== null && !dotsHidden ? (
            <Atlas
              image={resources.sprite}
              sprites={resources.sparkSprites}
              transforms={sparkTransforms}
              sampling={ATLAS_SAMPLING}
            />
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
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
});
