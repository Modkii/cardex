/**
 * Shader SkSL que desenha uma chapa de tinta (`plate.ts`): a imagem dos pontos
 * já marmorizados, com o balanço da água e uma cor por cima.
 *
 * No portfólio cada ponto é desenhado na posição de repouso mais um ruído
 * suave e lento, o que dá vida sem acumular deformação. Aqui o ruído é o
 * mesmo, aplicado ao contrário: cada pixel busca na imagem o ponto que o
 * balanço trouxe até ele (o ruído varia tão devagar que a diferença some).
 */
/** Simplex noise 3D (Ashima Arts / Stefan Gustavson, MIT), o mesmo do portfólio. */
export const NOISE_SKSL = `
float3 mod289_3(float3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
float4 mod289_4(float4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
float4 permute(float4 x) { return mod289_4(((x * 34.0) + 1.0) * x); }
float4 taylorInvSqrt(float4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(float3 v) {
  const float2 C = float2(1.0 / 6.0, 1.0 / 3.0);
  const float4 D = float4(0.0, 0.5, 1.0, 2.0);
  float3 i = floor(v + dot(v, C.yyy));
  float3 x0 = v - i + dot(i, C.xxx);
  float3 g = step(x0.yzx, x0.xyz);
  float3 l = 1.0 - g;
  float3 i1 = min(g.xyz, l.zxy);
  float3 i2 = max(g.xyz, l.zxy);
  float3 x1 = x0 - i1 + C.xxx;
  float3 x2 = x0 - i2 + C.yyy;
  float3 x3 = x0 - D.yyy;
  i = mod289_3(i);
  float4 p = permute(permute(permute(
            i.z + float4(0.0, i1.z, i2.z, 1.0))
          + i.y + float4(0.0, i1.y, i2.y, 1.0))
          + i.x + float4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  float3 ns = n_ * D.wyz - D.xzx;
  float4 j = p - 49.0 * floor(p * ns.z * ns.z);
  float4 x_ = floor(j * ns.z);
  float4 y_ = floor(j - 7.0 * x_);
  float4 x = x_ * ns.x + ns.yyyy;
  float4 y = y_ * ns.x + ns.yyyy;
  float4 h = 1.0 - abs(x) - abs(y);
  float4 b0 = float4(x.xy, y.xy);
  float4 b1 = float4(x.zw, y.zw);
  float4 s0 = floor(b0) * 2.0 + 1.0;
  float4 s1 = floor(b1) * 2.0 + 1.0;
  float4 sh = -step(h, float4(0.0));
  float4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  float4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  float3 p0 = float3(a0.xy, h.x);
  float3 p1 = float3(a0.zw, h.y);
  float3 p2 = float3(a1.xy, h.z);
  float3 p3 = float3(a1.zw, h.w);
  float4 norm = taylorInvSqrt(float4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  float4 m = max(0.6 - float4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, float4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

/**
 * O shader de uma chapa. Com `alphaOnly`, a imagem é só a cobertura de tinta
 * em cada texel (a tinta ao vivo, `liveRaster.ts`) e a cor vem toda de
 * `u_color`; sem, a imagem já traz as cores (as dos cards) e `u_color` só as
 * multiplica.
 */
function plateSksl(alphaOnly: boolean): string {
  const color = alphaOnly
    ? `half a = plate.eval(rest * u_texels + float2(u_origin)).a * half(u_color.a);
  return half4(half3(u_color.rgb) * a, a);`
    : `half4 ink = plate.eval(rest * u_texels + float2(u_origin));
  half alpha = half(u_color.a);
  return half4(ink.rgb * half3(u_color.rgb) * alpha, ink.a * alpha);`;
  return `
uniform shader plate;
uniform float  u_origin;   // onde o canto da caixa fica dentro da imagem (texels)
uniform float  u_texels;   // texels por unidade do canvas
uniform float  u_time;     // tempo do ruído
uniform float2 u_sway;     // amplitude (unidades do canvas) e escala (1/unidade) do balanço; amplitude 0 desliga
uniform float4 u_color;    // a cor da tinta (alfa = opacidade), ou o que multiplica as cores da imagem
${NOISE_SKSL}
half4 main(float2 p) {
  float2 rest = p;
  if (u_sway.x > 0.0) {
    float2 q = p * u_sway.y;
    rest -= u_sway.x * float2(snoise(float3(q, u_time * 0.6)), snoise(float3(q + 41.0, u_time * 0.6 + 3.0)));
  }
  // A imagem vem com a cor já multiplicada pela opacidade; a saída também.
  ${color}
}
`;
}

export const PLATE_SKSL = plateSksl(false);
/** A tinta ao vivo: a imagem é a cobertura de tinta, num canal só. */
export const LIVE_SKSL = plateSksl(true);

export interface PlateUniformsInput {
  /** Tempo do ruído; não finito → 0. */
  time: number;
  /** false desliga o balanço (movimento reduzido). */
  swaying: boolean;
  /** O balanço, em pontos de tela (amplitude) e 1/ponto (escala do ruído). */
  sway: { amplitude: number; scale: number };
  /** Quantos pontos de tela cabem numa unidade do canvas. */
  downscale: number;
  /** Cor que multiplica a imagem, em hex. */
  color: string;
  /** Onde o canto da caixa fica dentro da imagem, em texels. */
  origin: number;
  /** Texels por unidade do canvas. */
  texels: number;
}

export type PlateUniforms = Record<string, number | number[]>;

/** "#RRGGBB" → [r, g, b, 1] em 0–1. */
export function hexToRgba(hex: string): number[] {
  'worklet';
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

export function plateUniforms(input: PlateUniformsInput): PlateUniforms {
  'worklet';
  const { sway, downscale } = input;
  return {
    u_origin: input.origin,
    u_texels: input.texels,
    u_time: Number.isFinite(input.time) ? input.time : 0,
    u_sway: [input.swaying ? sway.amplitude / downscale : 0, sway.scale * downscale],
    u_color: hexToRgba(input.color),
  };
}
