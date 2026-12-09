/**
 * A tinta do portfólio como fundo: uma chapa de `plates/`, com os pontos já
 * marmorizados pela simulação de lá (`npm run ink:build`), desenhada numa cor
 * só e bem discreta.
 *
 * O movimento é o do portfólio com a água parada: só o balanço (18 px,
 * devagar), que não deforma a tinta. Com "reduzir movimento" vira um quadro
 * parado, como lá. Não recebe toques.
 */
import { Canvas, ImageShader, Rect, Shader } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { PixelRatio, View } from 'react-native';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';

import { plateEffect } from './inkEffect';
import { plateFactor, type InkPlate } from './plate';
import { plateImage } from './plateImage';
import { plateUniforms } from './plateShader';

/**
 * O canvas tem metade dos pontos da tela e é ampliado 2×. Num iPhone 3x dá
 * 1,5 px do aparelho por ponto, o teto que o portfólio usa no celular.
 */
const DOWNSCALE = 2;
/** O balanço é lento: 20 quadros por segundo bastam e poupam bateria. */
const FRAME_MS = 50;
/** Do portfólio: o tempo do ruído avança 0,05 por segundo. */
const NOISE_SPEED = 0.05;

export interface InkFieldProps {
  /** A chapa de tinta a desenhar (de `plates/`). */
  plate: InkPlate;
  width: number;
  height: number;
  /** false pausa o balanço (tela fora de foco ou fora da vista). */
  active: boolean;
  /** Opacidade da tinta. Padrão: a do tema. */
  opacity?: number;
}

export function InkField({ plate, width, height, active, opacity }: InkFieldProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const moving = active && !reduced;
  const color = theme.colors.ink;
  // A imagem da chapa tem os pixels do aparelho que o canvas tem, e nunca menos de um por ponto de tela.
  const texels = Math.max(1, PixelRatio.get() / DOWNSCALE);
  const drawn = useMemo(
    () => (width > 0 && height > 0 ? plateImage(plate, width, height, texels) : null),
    [plate, width, height, texels],
  );
  const origin = drawn?.origin ?? 0;
  const scale = plate.scale * plateFactor(plate, width);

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

  // O balanço só é desligado por "reduzir movimento": numa pausa o relógio para e a tinta fica
  // onde estava, em vez de pular de volta para a posição sem balanço.
  const uniforms = useDerivedValue(() =>
    plateUniforms({
      time: clock.value * NOISE_SPEED,
      swaying: !reduced,
      scale,
      downscale: DOWNSCALE,
      color,
      origin,
      texels: texels * DOWNSCALE,
    }),
  );

  const effect = plateEffect();
  if (effect === null || drawn === null) return null;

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
        <Rect x={0} y={0} width={w} height={h}>
          <Shader source={effect} uniforms={uniforms}>
            <ImageShader image={drawn.image} tx="decal" ty="decal" fit="none" />
          </Shader>
        </Rect>
      </Canvas>
    </View>
  );
}
