/**
 * Shader SkSL que desenha uma chapa de tinta (`plate.ts`): a imagem dos pontos
 * já marmorizados, com o balanço da água do portfólio e a cor do tema.
 *
 * No portfólio cada ponto é desenhado na posição de repouso mais 18 px de um
 * ruído suave e lento, o que dá vida sem acumular deformação. Aqui o ruído é
 * o mesmo, aplicado ao contrário: cada pixel busca na imagem o ponto que o
 * balanço trouxe até ele (o ruído varia tão devagar que a diferença some).
 */
import { NOISE_SKSL, hexToRgba } from './inkShader';
import { SWAY_AMP, SWAY_SCALE } from './plate';

export const PLATE_SKSL = `
uniform shader plate;
uniform float  u_origin;   // onde o canto da caixa fica dentro da imagem (texels)
uniform float  u_texels;   // texels por unidade do canvas
uniform float  u_time;     // tempo do ruído
uniform float2 u_sway;     // amplitude (unidades do canvas) e escala (1/unidade) do balanço; amplitude 0 desliga
uniform float4 u_color;
${NOISE_SKSL}
half4 main(float2 p) {
  float2 rest = p;
  if (u_sway.x > 0.0) {
    float2 q = p * u_sway.y;
    rest -= u_sway.x * float2(snoise(float3(q, u_time * 0.6)), snoise(float3(q + 41.0, u_time * 0.6 + 3.0)));
  }
  half ink = plate.eval(rest * u_texels + float2(u_origin)).a * half(u_color.a);
  return half4(half3(u_color.rgb) * ink, ink);
}
`;

export interface PlateUniformsInput {
  /** Tempo do ruído (o relógio vezes 0,05, como no portfólio); não finito → 0. */
  time: number;
  /** false desliga o balanço (movimento reduzido). */
  swaying: boolean;
  /** Quanto a tinta foi encolhida em relação ao portfólio, já com o ajuste à largura da tela. */
  scale: number;
  /** Quantos pontos de tela cabem numa unidade do canvas. */
  downscale: number;
  /** Cor da tinta, em hex. */
  color: string;
  /** Onde o canto da caixa fica dentro da imagem, em texels. */
  origin: number;
  /** Texels por unidade do canvas. */
  texels: number;
}

export type PlateUniforms = Record<string, number | number[]>;

export function plateUniforms(input: PlateUniformsInput): PlateUniforms {
  'worklet';
  const { scale, downscale } = input;
  return {
    u_origin: input.origin,
    u_texels: input.texels,
    u_time: Number.isFinite(input.time) ? input.time : 0,
    // O balanço encolhe junto com a tinta, para a tinta pequena ser a mesma tinta, só menor.
    u_sway: [input.swaying ? (SWAY_AMP * scale) / downscale : 0, (SWAY_SCALE * downscale) / scale],
    u_color: hexToRgba(input.color),
  };
}
