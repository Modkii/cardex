/**
 * A tinta do portfólio ao vivo atrás de uma tela inteira (a aba Cardex).
 *
 * A tela abre como a página do portfólio: a corrente de gotas já aberta (a
 * chapa) e, 400 ms depois, a gota principal abrindo ao vivo e marmorizando a
 * água, que assenta em cerca de meio minuto. Um toque solta outra gota e a
 * rolagem mexe na água de leve (`LiveInkHandle`). Assentada, a tinta só
 * balança, como os outros fundos.
 *
 * A simulação (`liveInk.ts`) roda na thread do JavaScript, só enquanto a água
 * se mexe e no ritmo que ela pede; cada quadro vira uma imagem de um canal
 * (`liveRaster.ts`) que o shader das chapas balança e tinge na thread de
 * interface. Com "reduzir movimento", a gota principal abre de uma vez, sem
 * fluxo nem balanço, e toques e rolagem não mexem na tinta, como lá.
 */
import { AlphaType, Canvas, ColorType, ImageShader, Rect, Shader, Skia, type SkImage } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useDerivedValue, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { useAppActive } from '@/scene/useAutoAdvance';
import { useTheme } from '@/theme/theme';

import { liveEffect } from './inkEffect';
import { HERO_DELAY, LiveInk } from './liveInk';
import { LiveLoop } from './liveLoop';
import { createLiveRaster, rasterize, type LiveRaster } from './liveRaster';
import { plateOnScreen, portfolioSway, type InkPlate } from './plate';
import { plateUniforms } from './plateShader';
import { useSwayClock } from './useSwayClock';
import { DROP_SECONDS, NOISE_SPEED } from './water';

/** Como os outros fundos: o canvas tem metade dos pontos da tela e é ampliado 2×, e o balanço anda a 20 quadros por segundo. */
const DOWNSCALE = 2;
const SWAY_FRAME_MS = 50;
/** Lugar na água, além da tinta da chapa, para a gota principal e as dos toques. */
const ROOM = 16_000;
/** Com movimento reduzido, a gota principal abre de uma vez, nestes passos. */
const STILL_STEP = 0.1;
/** Imagens antigas guardadas antes de liberar: a thread de interface ainda pode estar desenhando a anterior. */
const KEEP_IMAGES = 2;

export interface LiveInkHandle {
  /** Uma gota em (x, y), em pontos da janela (o `pageX`, `pageY` de um toque). */
  drop(x: number, y: number, scale?: number): void;
  /** A página rolando a `velocity` pontos por segundo. */
  scroll(velocity: number): void;
}

export interface LiveInkBackdropProps {
  /** Uma chapa da tinta ao vivo (com `live`). */
  plate: InkPlate;
  ref?: Ref<LiveInkHandle>;
}

export function LiveInkBackdrop({ plate, ref }: LiveInkBackdropProps) {
  const { width, height } = useWindowDimensions();
  const focused = useIsFocused();
  const appActive = useAppActive();

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 && height > 0 && plate.live !== undefined ? (
        // Outro tamanho de janela (o aparelho girou) é outra água.
        <LiveInkField key={`${width}x${height}`} plate={plate} width={width} height={height} active={focused && appActive} ref={ref} />
      ) : null}
    </View>
  );
}

interface Water {
  ink: LiveInk;
  raster: LiveRaster;
  sway: { amplitude: number; scale: number };
}

/** A água da tela: a tinta da chapa na tela e a gota principal a caminho. */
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
  const sway = portfolioSway(on.scale);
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
  ref?: Ref<LiveInkHandle>;
}

function LiveInkField({ plate, width, height, active, ref }: LiveInkFieldProps) {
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
  const { amplitude, scale: swayScale } = water.sway;
  const origin = water.raster.margin * water.raster.texels;
  const texels = water.raster.texels * DOWNSCALE;
  const color = theme.colors.ink;
  const uniforms = useDerivedValue(() =>
    plateUniforms({
      time: clock.value * NOISE_SPEED,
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
    <View
      style={{
        position: 'absolute',
        // Ampliado a partir do centro, o canvas menor cobre a tela inteira.
        left: (width - w) / 2,
        top: (height - h) / 2,
        width: w,
        height: h,
        opacity: theme.inkOpacity,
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
  );
}
