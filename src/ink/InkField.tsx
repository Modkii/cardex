/**
 * A tinta do portfólio como fundo: a corrente de gotas de `inkChain.ts`,
 * desenhada pelo mesmo shader dos cards, em uma cor só e bem discreta.
 *
 * O movimento é o do portfólio parado: a gota principal abre ao vivo e
 * depois só a água balança (18 px, devagar). Com "reduzir movimento" vira
 * um quadro parado, como lá. Não recebe toques.
 */
import { Canvas, Rect, Shader } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';

import { MAX_CHAIN, chainState, inkChain, type ChainDrop } from './inkChain';
import type { InkParams, InkState } from './inkDots';
import { inkEffect } from './inkEffect';
import { buildInkUniforms, type InkUniforms } from './inkShader';

/**
 * O canvas tem metade dos pontos da tela e é ampliado 2×. Num iPhone 3x dá
 * 1,5 px do aparelho por ponto, o teto que o portfólio usa no celular.
 */
const DOWNSCALE = 2;
/** O balanço é lento: 20 quadros por segundo bastam e poupam bateria. */
const FRAME_MS = 50;
/** Do portfólio: balanço de 18 px, ruído a 1/700 px, tempo do ruído a 0,05 por segundo. */
const SWAY_AMP = 18;
const SWAY_SCALE = 1 / 700;
const NOISE_SPEED = 0.05;
/** Pontos do portfólio no celular (um anel por gota, ponto de ~1,3 px, um a cada ~2,3 px), em unidades do canvas. */
const FIELD_PARAMS: InkParams = {
  rings: 1,
  density: 1,
  dotRadius: 0.7 / DOWNSCALE,
  cell: 2.3 / DOWNSCALE,
  sway: 0,
  speed: 1,
  dropCount: 2,
};
const NO_DROP: ChainDrop = { x: 0, y: 0, radius: 1, settled: true, pushers: [], pusherLive: [] };
const CLOSED: InkState = { spread: 0, dropRadii: [0, 0, 0, 0] };

function fieldUniforms(
  drop: ChainDrop | undefined,
  t: number,
  swaying: boolean,
  color: string,
  seed: number,
  scale: number,
): InkUniforms {
  'worklet';
  const d = drop ?? NO_DROP;
  return buildInkUniforms({
    params: FIELD_PARAMS,
    drops: d.pushers,
    state: drop ? chainState(d, t) : CLOSED,
    time: t * NOISE_SPEED,
    center: { x: d.x / DOWNSCALE, y: d.y / DOWNSCALE },
    radius: d.radius / DOWNSCALE,
    colors: [color],
    seed,
    animated: swaying,
    // O balanço encolhe junto com a corrente, para a tinta pequena ser a mesma tinta, só menor.
    sway: { amplitude: (SWAY_AMP * scale) / DOWNSCALE, scale: (SWAY_SCALE * DOWNSCALE) / scale },
    edge: 0.6 / DOWNSCALE,
  });
}

export interface InkFieldProps {
  width: number;
  height: number;
  seed: number;
  /** false pausa o movimento (tela fora de foco ou fora da vista). */
  active: boolean;
  /** Encolhe a corrente, para caixas menores que a tela. */
  scale?: number;
  /** Altura da gota principal, como fração da caixa. */
  heroAt?: number;
  /** Opacidade da tinta. Padrão: a do tema. */
  opacity?: number;
}

export function InkField({ width, height, seed, active, scale, heroAt, opacity }: InkFieldProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const moving = active && !reduced;
  const chain = useMemo(() => inkChain({ width, height, seed, scale, heroAt }), [width, height, seed, scale, heroAt]);
  const color = theme.colors.ink;
  const k = scale !== undefined && scale > 0 ? scale : 1;

  const clock = useSharedValue(0);
  const pending = useSharedValue(0);
  const frame = useFrameCallback((info) => {
    pending.value += Math.min(info.timeSincePreviousFrame ?? 0, 100);
    if (pending.value >= FRAME_MS) {
      clock.value += pending.value / 1000;
      pending.value = 0;
    }
  }, moving);
  useEffect(() => {
    frame.setActive(moving);
  }, [frame, moving]);

  // Um uniform por vaga da corrente (o número de hooks não pode mudar com o tamanho da tela).
  // O balanço só é desligado por "reduzir movimento": numa pausa o relógio para e a tinta fica
  // onde estava, em vez de pular de volta para a posição sem balanço.
  const u0 = useDerivedValue(() => fieldUniforms(chain[0], reduced ? Number.POSITIVE_INFINITY : clock.value, !reduced, color, seed, k));
  const u1 = useDerivedValue(() => fieldUniforms(chain[1], reduced ? Number.POSITIVE_INFINITY : clock.value, !reduced, color, seed + 1, k));
  const u2 = useDerivedValue(() => fieldUniforms(chain[2], reduced ? Number.POSITIVE_INFINITY : clock.value, !reduced, color, seed + 2, k));
  const u3 = useDerivedValue(() => fieldUniforms(chain[3], reduced ? Number.POSITIVE_INFINITY : clock.value, !reduced, color, seed + 3, k));
  const slots = [u0, u1, u2, u3].slice(0, MAX_CHAIN);

  const effect = inkEffect();
  if (effect === null || chain.length === 0) return null;

  const w = width / DOWNSCALE;
  const h = height / DOWNSCALE;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        // Ampliado a partir do centro, o canvas de metade do tamanho cobre a caixa inteira.
        left: (width - w) / 2,
        top: (height - h) / 2,
        width: w,
        height: h,
        opacity: opacity ?? theme.inkOpacity,
        transform: [{ scale: DOWNSCALE }],
      }}
    >
      <Canvas style={{ width: w, height: h }}>
        {slots.map((uniforms, index) => {
          const drop = chain[index];
          if (!drop) return null;
          // Só a região que a gota alcança, com folga para o empurrão das outras e o balanço.
          const reach = (drop.radius * 1.5 + SWAY_AMP * k) / DOWNSCALE;
          return (
            <Rect
              key={index}
              x={drop.x / DOWNSCALE - reach}
              y={drop.y / DOWNSCALE - reach}
              width={reach * 2}
              height={reach * 2}
            >
              <Shader source={effect} uniforms={uniforms} />
            </Rect>
          );
        })}
      </Canvas>
    </View>
  );
}
