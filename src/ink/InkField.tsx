/**
 * A tinta do portfólio: uma chapa de `plates/`, com os pontos já marmorizados
 * pela simulação de lá (`npm run ink:build`). Como fundo de tela ela sai numa
 * cor só, a do tema, e bem discreta; em volta de um card, nas cores da
 * raridade (`Suminagashi.tsx`).
 *
 * O movimento é o do portfólio com a água parada: só o balanço, que não
 * deforma a tinta. Com "reduzir movimento" vira um quadro parado, como lá.
 * Não recebe toques.
 */
import { Canvas, ImageShader, Rect, Shader } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { PixelRatio, View } from 'react-native';
import { useDerivedValue, useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/theme';

import { plateEffect } from './inkEffect';
import { plateFactor, portfolioSway, type InkPlate } from './plate';
import { plateImage, whyNoPlate } from './plateImage';
import { plateUniforms } from './plateShader';
import { useSwayClock } from './useSwayClock';

/**
 * Num fundo de tela, o canvas tem metade dos pontos da tela e é ampliado 2×.
 * Num iPhone 3x dá 1,5 px do aparelho por ponto, o teto que o portfólio usa no
 * celular. O balanço é lento: 20 quadros por segundo bastam e poupam bateria.
 */
const SOFT = { downscale: 2, frameMs: 50 };
/** Num card a tinta é pequena e fica ao lado da foto: todos os pixels do aparelho, a 30 quadros por segundo. */
const CRISP = { downscale: 1, frameMs: 33 };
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
  /** A cor de cada gota, em rodízio (a lista não pode mudar a cada render). Sem isso, a tinta tem a cor do tema. */
  colors?: string[];
  /** O balanço, em pontos de tela. Padrão: o do portfólio (18 px, ruído de 1/700 px), encolhido com a tinta. */
  sway?: { amplitude: number; scale: number };
  /** Quanto o tempo do ruído avança por segundo. Padrão: o do portfólio. */
  noiseSpeed?: number;
  /** De onde o tempo do ruído começa. */
  phase?: number;
  /** A chapa cobre a caixa inteira, seja qual for o tamanho (a tinta de um card). */
  cover?: boolean;
  /** Tinta nítida, com todos os pixels do aparelho (a de um card). */
  crisp?: boolean;
}

export function InkField({
  plate,
  width,
  height,
  active,
  opacity,
  colors,
  sway,
  noiseSpeed = NOISE_SPEED,
  phase = 0,
  cover = false,
  crisp = false,
}: InkFieldProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const moving = active && !reduced;
  const { downscale, frameMs } = crisp ? CRISP : SOFT;
  // Com as cores já na imagem, o shader não tinge nada.
  const color = colors ? '#FFFFFF' : theme.colors.ink;
  const { amplitude, scale: swayScale } = sway ?? portfolioSway(plate.scale * plateFactor(plate, width, cover));
  // A imagem da chapa tem os pixels do aparelho que o canvas tem, e nunca menos de um por ponto de tela.
  const texels = Math.max(1, PixelRatio.get() / downscale);
  const drawn = useMemo(
    () => (width > 0 && height > 0 ? plateImage(plate, width, height, texels, { cover, sway: amplitude, colors }) : null),
    [plate, width, height, texels, cover, amplitude, colors],
  );
  const origin = drawn?.origin ?? 0;

  const clock = useSwayClock(moving, frameMs);

  // O balanço só é desligado por "reduzir movimento": numa pausa o relógio para e a tinta fica
  // onde estava, em vez de pular de volta para a posição sem balanço.
  const uniforms = useDerivedValue(() =>
    plateUniforms({
      time: phase + clock.value * noiseSpeed,
      swaying: !reduced,
      sway: { amplitude, scale: swayScale },
      downscale,
      color,
      origin,
      texels: texels * downscale,
    }),
  );

  const effect = plateEffect();
  if (effect === null || drawn === null) {
    // No Expo Go (desenvolvimento), a falha aparece na própria caixa: o terminal do Metro nem sempre está à vista.
    const why =
      effect === null
        ? 'o shader não compilou'
        : width > 0 && height > 0
          ? whyNoPlate(plate, width, height, texels, { cover, sway: amplitude, colors })
          : null;
    if (!__DEV__ || why === null) return null;
    return (
      <View pointerEvents="none" style={{ position: 'absolute', left: 6, top: 6, right: 6 }}>
        <AppText variant="caption" muted>{`Tinta: ${why}`}</AppText>
      </View>
    );
  }

  const w = width / downscale;
  const h = height / downscale;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        // Ampliado a partir do centro, o canvas menor cobre a caixa inteira.
        left: (width - w) / 2,
        top: (height - h) / 2,
        width: w,
        height: h,
        opacity: opacity ?? theme.inkOpacity,
        transform: [{ scale: downscale }],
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
