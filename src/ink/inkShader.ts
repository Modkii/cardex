/**
 * Shader SkSL da tinta suminagashi: o desenho em pontos do motor do portfólio
 * (WebGL2), reescrito para um fragment shader do Skia.
 *
 * Para cada pixel: desfaz o balanço da água, desfaz as gotas d'água (quem
 * cai dentro de uma é água, sem tinta), desfaz a abertura da gota de tinta e
 * chega ao "espaço de nascimento", onde o padrão é fixo: anéis em área e uma
 * grade de células com um ponto sorteado por célula. Cada ponto candidato
 * volta pelo caminho direto até a tela, e o pixel pinta se cai dentro dele,
 * então os pontos ficam redondos mesmo com a tinta deformada.
 */
import { INK_FRACTION, MAX_DROPS, type InkParams, type InkState, type WaterDrop } from './inkDots';

/** Simplex noise 3D (Ashima Arts / Stefan Gustavson, MIT), o mesmo do portfólio. */
const NOISE = `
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

export const INK_SKSL = `
uniform float2 u_center;      // centro da gota de tinta (px)
uniform float  u_radius;      // raio final da gota de tinta (px)
uniform float  u_time;        // relógio escalado (s)
uniform float  u_spread;      // quanto a gota de tinta abriu, 0–1
uniform float4 u_drops[${MAX_DROPS}]; // gotas d'água: x, y, raio atual (normalizados), 0
uniform float  u_dropCount;
uniform float  u_rings;
uniform float  u_density;     // fração das células com ponto no miolo da faixa
uniform float  u_dotRadius;   // px
uniform float  u_cell;        // espaçamento da grade (px)
uniform float  u_sway;        // amplitude do balanço (px); 0 desliga
uniform float  u_swayScale;   // escala espacial do balanço (1/px)
uniform float  u_edge;        // meia largura da borda suave do ponto (px)
uniform float4 u_colors[4];   // cores por anel (alternam quando há mais de uma)
uniform float  u_colorCount;
uniform float  u_seed;

const float INK_FRACTION = ${INK_FRACTION};
const float WATER = 1.0 - INK_FRACTION;
${NOISE}
// Hash sem seno (Dave Hoskins): o clássico fract(sin(x) * 43758) perde
// precisão em float32 e devolvia 0 exato numa grade regular de células.
float hash12(float2 p) {
  float3 p3 = fract(float3(p.x, p.y, p.x) * 0.1031 + u_seed * 0.0173);
  p3 += dot(p3, float3(p3.y, p3.z, p3.x) + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Perfil da tinta na coordenada de área a = x²: água no começo de cada par,
// depois uma faixa com miolo cheio e borda curta.
float inkProfile(float a) {
  float u = fract(a * u_rings);
  if (u < WATER) return 0.0;
  float t = (u - WATER) / INK_FRACTION;
  float s = 2.0 * t - 1.0;
  float s2 = s * s;
  return 1.0 - s2 * s2 * s2;
}

half4 main(float2 p) {
  // 1. Balanço da água (aproximação do inverso: amplitude pequena e suave).
  float2 q = p;
  if (u_sway > 0.0) {
    float2 s = p * u_swayScale;
    q -= u_sway * float2(snoise(float3(s, u_time * 0.6)), snoise(float3(s + 41.0, u_time * 0.6 + 3.0)));
  }

  // 2. Desfaz as gotas d'água, da última para a primeira. Dentro de uma é água.
  float2 pos = (q - u_center) / u_radius;
  bool water = false;
  for (int i = ${MAX_DROPS - 1}; i >= 0; i--) {
    if (float(i) < u_dropCount) {
      float4 d = u_drops[i];
      float2 v = pos - d.xy;
      float d2 = dot(v, v);
      float r2 = d.z * d.z;
      if (d2 < r2) {
        water = true;
      } else {
        pos = d.xy + v * sqrt((d2 - r2) / max(d2, 1e-6));
      }
    }
  }
  if (water) return half4(0.0);

  // 3. Desfaz a abertura da gota de tinta: quem está a ρ do centro nasceu em
  //    x com x² = ρ² + 1 − spread². Fora da gota (x > 1) não há tinta.
  float rho2 = dot(pos, pos);
  float x2 = rho2 + 1.0 - u_spread * u_spread;
  if (u_spread <= 0.0 || x2 > 1.0) return half4(0.0);
  float2 birth = pos * sqrt(x2 / max(rho2, 1e-6));

  // 4. Pontos candidatos: a célula do pixel e as vizinhas, no espaço de nascimento.
  float cellN = u_cell / u_radius;
  float2 cellId = floor(birth / cellN);
  float best = 0.0;
  float4 color = float4(0.0);
  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      float2 id = cellId + float2(float(i), float(j));
      float2 jitter = float2(hash12(id), hash12(id + 17.31));
      float2 cb = (id + 0.5 + (jitter - 0.5) * 0.9) * cellN;
      float a = dot(cb, cb);
      float keep = (a <= 1.0 && hash12(id + 7.7) < u_density * inkProfile(a)) ? 1.0 : 0.0;
      float r2c = a - 1.0 + u_spread * u_spread;
      if (keep > 0.5 && r2c >= 0.0) {
        // Caminho direto: abertura da gota de tinta e depois cada gota d'água.
        float2 c = cb * sqrt(r2c / max(a, 1e-6));
        for (int k = 0; k < ${MAX_DROPS}; k++) {
          if (float(k) < u_dropCount) {
            float4 d = u_drops[k];
            float2 v = c - d.xy;
            float d2 = max(dot(v, v), 1e-6);
            c = d.xy + v * sqrt(1.0 + d.z * d.z / d2);
          }
        }
        float2 screen = u_center + c * u_radius;
        float dist = length(q - screen);
        float cov = 1.0 - smoothstep(u_dotRadius - u_edge, u_dotRadius + u_edge, dist);
        if (cov > best) {
          best = cov;
          float ci = mod(floor(a * u_rings), u_colorCount);
          color = u_colors[0];
          if (ci > 0.5) color = u_colors[1];
          if (ci > 1.5) color = u_colors[2];
          if (ci > 2.5) color = u_colors[3];
        }
      }
    }
  }
  return half4(half3(color.rgb) * half(best), half(best));
}
`;

export interface InkUniformsInput {
  params: InkParams;
  drops: WaterDrop[];
  state: InkState;
  /** Relógio escalado em segundos; não finito → 0 */
  time: number;
  center: { x: number; y: number };
  radius: number;
  /** Cores em hex (#RRGGBB), 1 a 4 */
  colors: string[];
  seed: number;
  /** Desliga o balanço quando false */
  animated: boolean;
  /** Balanço em px e em 1/px (os valores do portfólio no fundo de tela). Sem isso, vale o dos cards: `params.sway` × raio, a 1/120. */
  sway?: { amplitude: number; scale: number };
  /** Meia largura da borda suave do ponto, em px do canvas. Padrão: 0,6. */
  edge?: number;
}

export type InkUniforms = Record<string, number | number[]>;

/** "#RRGGBB" → [r, g, b, 1] em 0–1. */
export function hexToRgba(hex: string): number[] {
  'worklet';
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

/** Monta os uniforms do shader (arrays achatados no tamanho fixo que o SkSL espera). */
export function buildInkUniforms(input: InkUniformsInput): InkUniforms {
  'worklet';
  const { params, drops, state, center, radius, colors, seed, animated } = input;
  const dropData: number[] = [];
  for (let k = 0; k < MAX_DROPS; k++) {
    const d = drops[k];
    dropData.push(d?.x ?? 0, d?.y ?? 0, state.dropRadii[k] ?? 0, 0);
  }
  const colorData: number[] = [];
  for (let k = 0; k < 4; k++) {
    const c = colors[k] ?? colors[0] ?? '#FFFFFF';
    colorData.push(...hexToRgba(c));
  }
  return {
    u_center: [center.x, center.y],
    u_radius: radius,
    u_time: Number.isFinite(input.time) ? input.time : 0,
    u_spread: state.spread,
    u_drops: dropData,
    u_dropCount: Math.min(drops.length, MAX_DROPS),
    u_rings: params.rings,
    u_density: params.density,
    u_dotRadius: params.dotRadius,
    u_cell: params.cell,
    u_sway: animated ? (input.sway?.amplitude ?? params.sway * radius) : 0,
    u_swayScale: input.sway?.scale ?? 1 / 120,
    u_edge: input.edge ?? 0.6,
    u_colors: colorData,
    u_colorCount: Math.max(1, Math.min(colors.length, 4)),
    u_seed: seed,
  };
}
