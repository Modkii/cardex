/**
 * A tinta do portfólio ao vivo numa caixa: a cena do mostruário, atrás do carro
 * (a silhueta dele, na cor do fundo, esconde a tinta que passa por trás).
 *
 * A caixa abre como a página do portfólio: as gotas da corrente já abertas (a
 * chapa) e, 400 ms depois, a gota principal abrindo ao vivo e marmorizando a
 * água, que assenta em cerca de meio minuto. Um toque solta outra gota e a
 * rolagem mexe na água de leve (`LiveInkHandle`). Assentada, a tinta só
 * balança, mais longe e bem mais depressa que no portfólio (`showcaseSway`),
 * para não parecer parada. Nas bordas de cima e de baixo ela some no fundo
 * (`INK_FADE`).
 *
 * A água só começa quando `start` liga: a tela Cardex liga depois do primeiro
 * quadro do carro, para a simulação não disputar o JavaScript com a cena
 * enquanto ela monta (o carro demorava a aparecer com a tinta na tela inteira).
 *
 * A simulação (`liveInk.ts`) roda na thread do JavaScript, só enquanto a água
 * se mexe e no ritmo que ela pede; cada quadro vira uma imagem de um canal
 * (`liveRaster.ts`) que o shader das chapas balança e tinge na thread de
 * interface. Com "reduzir movimento", a gota principal abre de uma vez, sem
 * fluxo nem balanço, e toques e rolagem não mexem na tinta, como lá.
 */
import { AlphaType, Canvas, ColorType, ImageShader, Rect, Shader, Skia, type SkImage } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { useAppActive } from '@/scene/useAutoAdvance';
import { useTheme } from '@/theme/theme';

import { liveEffect } from './inkEffect';
import { HERO_DELAY, LiveInk } from './liveInk';
import { LiveLoop } from './liveLoop';
import { createLiveRaster, rasterize, type LiveRaster } from './liveRaster';
import { plateOnScreen, showcaseSway, type InkPlate } from './plate';
import { plateUniforms } from './plateShader';
import { useSwayClock } from './useSwayClock';
import { DROP_SECONDS, NOISE_SPEED } from './water';

/** O canvas tem metade dos pontos da caixa e é ampliado 2×, e o balanço anda a 20 quadros por segundo. */
const DOWNSCALE = 2;
const SWAY_FRAME_MS = 50;
/** Lugar na água, além da tinta da chapa, para a gota principal e as dos toques. */
const ROOM = 16_000;
/** Com movimento reduzido, a gota principal abre de uma vez, nestes passos. */
const STILL_STEP = 0.1;
/** Imagens antigas guardadas antes de liberar: a thread de interface ainda pode estar desenhando a anterior. */
const KEEP_IMAGES = 2;
/** Até onde a tinta some no fundo, em fração da altura da caixa: do alto até `top`, e de `bottom` até o pé. */
export const INK_FADE = { top: 0.1, bottom: 0.78 } as const;

export interface LiveInkHandle {
  /** Uma gota em (x, y), em pontos dentro da caixa (o `locationX`, `locationY` de um toque na cena). */
  drop(x: number, y: number, scale?: number): void;
  /** A página rolando a `velocity` pontos por segundo. */
  scroll(velocity: number): void;
}

export interface LiveInkBackdropProps {
  /** Uma chapa da tinta ao vivo (com `live`). */
  plate: InkPlate;
  /** O tamanho da caixa, em pontos; ela fica no canto de cima e à esquerda do pai. */
  width: number;
  height: number;
  /** A água só começa quando liga (e não para mais por isso). */
  start?: boolean;
  /** false com a caixa fora da vista (página rolada, painel por cima): a tinta para onde estava. */
  visible?: boolean;
  /** A opacidade da tinta; sem ela, a do tema. */
  opacity?: number;
  ref?: Ref<LiveInkHandle>;
}

export function LiveInkBackdrop({ plate, width, height, start = true, visible = true, opacity, ref }: LiveInkBackdropProps) {
  const focused = useIsFocused();
  const appActive = useAppActive();
  // Depois de começar, a água continua montada: `start` não desliga a tinta.
  const [started, setStarted] = useState(start);
  if (start && !started) setStarted(true);

  return (
    <View
      style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {started && width > 0 && height > 0 && plate.live !== undefined ? (
        // Outro tamanho de caixa (o aparelho girou) é outra água.
        <LiveInkField
          key={`${width}x${height}`}
          plate={plate}
          width={width}
          height={height}
          active={focused && appActive && visible}
          opacity={opacity}
          ref={ref}
        />
      ) : null}
    </View>
  );
}

interface Water {
  ink: LiveInk;
  raster: LiveRaster;
  sway: { amplitude: number; scale: number; speed: number };
}

/** A água da caixa: a tinta da chapa e a gota principal a caminho. */
function startWater(plate: InkPlate, width: number, height: number, reduced: boolean): Water {
  const on = plateOnScreen(plate, width);
  const live = plate.live ?? { hero: { x: 0, y: 0, scale: 0 }, water: { x: 0, y: 0 }, density: 0, seed: 1 };
  const ink = new LiveInk({
    points: on.points,
    scale: on.scale,
    width,
    height,
    seed: live.seed,
    density: live.density,
    capacity: plate.count + ROOM,
    speed: reduced ? 0 : 1,
    // O canto da tela na água do portfólio: o da chapa, menos o que ela foi empurrada para o meio.
    water: { x: live.water.x - on.side / on.scale, y: live.water.y },
  });
  ink.drop(on.side + live.hero.x * on.factor, live.hero.y * on.factor, live.hero.scale, reduced ? 0 : HERO_DELAY);
  if (reduced) {
    // Movimento reduzido: a gota abre de uma vez, sem fluxo.
    for (let t = 0; t < DROP_SECONDS + 0.2; t += STILL_STEP) ink.step(STILL_STEP);
  }
  // Mais forte e mais rápido que o do portfólio, para a tinta não parecer parada depois de assentar.
  const sway = showcaseSway(on.scale);
  const dot = plate.dot * on.factor;
  return { ink, raster: createLiveRaster(width, height, Math.ceil(sway.amplitude + dot), dot), sway };
}

/** A imagem de um canal (só a cobertura de tinta) com os bytes do raster; null se o aparelho recusar. */
function pixelsImage(raster: LiveRaster): SkImage | null {
  try {
    const data = Skia.Data.fromBytes(new Uint8Array(raster.pixels.buffer));
    const info = { width: raster.width, height: raster.height, colorType: ColorType.Alpha_8, alphaType: AlphaType.Premul };
    const image = Skia.Image.MakeImage(info, data, raster.width);
    // A imagem guarda a própria referência aos bytes.
    data.dispose();
    return image;
  } catch (error) {
    console.warn('Suminagashi: não deu para desenhar a tinta ao vivo neste aparelho.', error);
    return null;
  }
}

interface LiveInkFieldProps {
  plate: InkPlate;
  width: number;
  height: number;
  active: boolean;
  opacity?: number;
  ref?: Ref<LiveInkHandle>;
}

function LiveInkField({ plate, width, height, active, opacity, ref }: LiveInkFieldProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [water] = useState(() => startWater(plate, width, height, reduced));
  const image = useSharedValue<SkImage | null>(null);
  const [painted, setPainted] = useState(false);
  const [loop] = useState(() => {
    // As imagens anteriores ficam guardadas um pouco: a thread de interface ainda pode estar desenhando uma delas.
    const old: SkImage[] = [];
    let current: SkImage | null = null;
    function paint() {
      rasterize(water.raster, water.ink.x, water.ink.y, water.ink.count);
      const next = pixelsImage(water.raster);
      if (next === null) return;
      image.value = next;
      if (current !== null) old.push(current);
      current = next;
      while (old.length > KEEP_IMAGES) old.shift()?.dispose();
      setPainted(true);
    }
    return { live: new LiveLoop(water.ink, paint), paint };
  });
  const running = active && !reduced;

  // O primeiro quadro: a tinta da chapa (com movimento reduzido, já com a gota principal aberta). Ao sair,
  // as imagens não são liberadas, porque a última ainda pode estar no canvas: o coletor de lixo cuida delas.
  useEffect(() => {
    loop.paint();
    return () => loop.live.setRunning(false);
  }, [loop]);

  useEffect(() => {
    loop.live.setRunning(running);
  }, [loop, running]);

  useImperativeHandle(ref, () => ({
    drop: (x: number, y: number, scale?: number) => loop.live.drop(x, y, scale),
    scroll: (velocity: number) => loop.live.scroll(velocity),
  }), [loop]);

  const clock = useSwayClock(running, SWAY_FRAME_MS);
  const { amplitude, scale: swayScale, speed: swaySpeed } = water.sway;
  const origin = water.raster.margin * water.raster.texels;
  const texels = water.raster.texels * DOWNSCALE;
  const color = theme.colors.ink;
  const uniforms = useDerivedValue(() =>
    plateUniforms({
      time: clock.value * NOISE_SPEED * swaySpeed,
      swaying: !reduced,
      sway: { amplitude, scale: swayScale },
      downscale: DOWNSCALE,
      color,
      origin,
      texels,
    }),
  );

  const effect = liveEffect();
  if (effect === null || !painted) return null;

  const w = width / DOWNSCALE;
  const h = height / DOWNSCALE;
  return (
    <>
      <View
        testID="live-ink"
        style={{
          position: 'absolute',
          // Ampliado a partir do centro, o canvas menor cobre a caixa inteira.
          left: (width - w) / 2,
          top: (height - h) / 2,
          width: w,
          height: h,
          opacity: opacity ?? theme.inkOpacity,
          transform: [{ scale: DOWNSCALE }],
        }}
      >
        <Canvas style={{ width: w, height: h }}>
          <Rect x={0} y={0} width={w} height={h}>
            <Shader source={effect} uniforms={uniforms}>
              <ImageShader image={image} tx="decal" ty="decal" fit="none" />
            </Shader>
          </Rect>
        </Canvas>
      </View>
      {/* Em cima e embaixo, a tinta some no fundo da tela em vez de acabar num corte reto. */}
      <LinearGradient
        testID="live-ink-fade-top"
        colors={[theme.colors.bg, theme.colors.bgClear]}
        style={[FADE_STYLE, { top: 0, height: height * INK_FADE.top }]}
      />
      <LinearGradient
        testID="live-ink-fade-bottom"
        colors={[theme.colors.bgClear, theme.colors.bg]}
        style={[FADE_STYLE, { top: height * INK_FADE.bottom, bottom: 0 }]}
      />
    </>
  );
}

const FADE_STYLE = { position: 'absolute', left: 0, right: 0 } as const;
