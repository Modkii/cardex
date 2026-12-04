/**
 * Tinta suminagashi ao redor do card, por raridade.
 *
 * O desenho é um shader do Skia (`inkShader.ts`), como no motor do portfólio
 * a tinta vive na GPU. O JS só cuida da linha do tempo: um relógio do
 * Reanimated escalado por `inkSpeed` abre a gota de tinta, deixa cair as
 * gotas d'água e depois mantém o balanço. Com `animated=false` desenha o
 * estado final, parado.
 */
import { Canvas, Fill, Shader, Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { rarityMeta } from '@/domain/rarity';
import type { Rarity } from '@/domain/types';

import { inkParams, inkState, waterDrops } from './inkDots';
import { INK_SKSL, buildInkUniforms } from './inkShader';

export interface SuminagashiProps {
  rarity: Rarity;
  width: number;
  height: number;
  animated: boolean;
  seed?: number;
}

let effectCache: SkRuntimeEffect | null | undefined;

/** Compila o shader uma vez por sessão; null se o aparelho recusar. */
function inkEffect(): SkRuntimeEffect | null {
  if (effectCache === undefined) {
    effectCache = Skia.RuntimeEffect.Make(INK_SKSL);
    if (effectCache === null) console.warn('Suminagashi: o shader da tinta não compilou neste aparelho.');
  }
  return effectCache;
}

export function Suminagashi({ rarity, width, height, animated, seed = 1 }: SuminagashiProps) {
  const meta = rarityMeta(rarity);
  const { intensity } = meta;
  const colors = useMemo(() => [...meta.colors], [meta.colors]);
  const params = useMemo(() => inkParams(intensity), [intensity]);
  const drops = useMemo(() => waterDrops({ intensity, seed }), [intensity, seed]);
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.hypot(width, height) / 2;

  // Relógio em segundos já escalados pela velocidade da raridade; Infinity = estado final.
  const clock = useSharedValue(animated ? 0 : Number.POSITIVE_INFINITY);
  const frame = useFrameCallback((info) => {
    clock.value = (info.timeSinceFirstFrame / 1000) * params.speed;
  }, animated);
  useEffect(() => {
    frame.setActive(animated);
    if (!animated) clock.value = Number.POSITIVE_INFINITY;
  }, [animated, clock, frame]);

  const uniforms = useDerivedValue(() =>
    buildInkUniforms({
      params,
      drops,
      state: inkState(clock.value, drops),
      time: clock.value,
      center: { x: cx, y: cy },
      radius,
      colors,
      seed,
      animated,
    }),
  );

  const effect = inkEffect();
  if (effect === null) return null;

  return (
    <Canvas style={{ width, height }}>
      <Fill>
        <Shader source={effect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}
