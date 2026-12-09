/**
 * Shader SkSL do chão da cena: anéis de suminagashi vistos em perspectiva,
 * feitos de pontos. O fundo é transparente e a tinta sai na cor do tema; o céu
 * acima do carro é a tinta do portfólio (`InkField`), não este shader.
 *
 * A regra é a da tinta do portfólio (a mesma de `scripts/ink/marbling.ts`): cada
 * gota nova que cai no centro empurra a tinta que já estava ali para fora,
 * conservando a área.
 * Aqui as gotas não param de cair, uma a cada `GROUND.period` segundos, então
 * os anéis andam para fora o tempo todo; um toque na cena adianta uma gota.
 *
 * Para cada pixel: desfaz o balanço da água, leva o pixel para o plano do chão
 * (a elipse vira círculo), descobre de qual gota é a área onde ele caiu e
 * volta até o "espaço de nascimento" dessa gota, onde o padrão é fixo: uma
 * grade de células com um ponto sorteado em cada. Cada candidato faz o caminho
 * direto até a tela, e o pixel pinta se cai dentro dele. Assim os pontos ficam
 * redondos, mesmo com o chão achatado pela perspectiva.
 */

/** Medidas do chão, em unidades da cena (390 × 330). */
export const GROUND = {
  /** Centro das gotas: embaixo do carro. */
  cx: 195,
  cy: 206,
  /** Raio do chão, e quanto a perspectiva achata a altura dos anéis. */
  radius: 310,
  squash: 0.24,
  /** Quantas gotas cabem no chão ao mesmo tempo. */
  rings: 6,
  /** Segundos entre uma gota e a próxima. */
  period: 5.2,
} as const;

export const GROUND_SKSL = `
uniform float uClock;
uniform float uTime;
uniform float2 uCenter;
uniform float uRadius;
uniform float uSquash;
uniform float uPixel;
uniform float3 uInk;

const float RINGS = ${GROUND.rings.toFixed(1)};
// Fração do meio de cada gota que é água, sem tinta (o anel é o resto).
const float WATER = 0.36;
// Lado da célula da grade de nascimento e raio do ponto, em unidades da cena.
const float CELL = 5.2;
const float DOT = 0.6;

// Hash sem seno (Dave Hoskins, MIT): três números em [0, 1) por célula.
float3 hash32(float2 p) {
  float3 p3 = fract(float3(p.xyx) * float3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

half4 main(float2 xy) {
  float ink = 0.0;

  // Balanço da água: o chão inteiro ondula devagar.
  float2 q = xy;
  q.x -= 3.2 * sin(uTime * 0.5 + xy.y * 0.045) + 1.6 * sin(uTime * 0.83 + xy.x * 0.03);
  q.y -= 1.3 * cos(uTime * 0.42 + xy.x * 0.035);

  // Plano do chão: a elipse da perspectiva vira um círculo de raio 1. A é a área até o centro.
  float2 g = float2((q.x - uCenter.x) / uRadius, (q.y - uCenter.y) / (uRadius * uSquash));
  float A = dot(g, g);
  if (A > 0.00002 && A < 1.0) {
    float dropArea = 1.0 / RINGS;
    float newest = floor(uClock);
    float opened = uClock - newest;
    // De qual gota é esta área: 0 é a mais nova (ainda abrindo), as outras já foram empurradas.
    float age = floor(A / dropArea + 1.0 - opened);
    float pushed = dropArea * (age - 1.0 + opened);
    float a = max(A - pushed, 0.0);
    float2 born = g * sqrt(a / A);
    float cell = CELL / uRadius;
    float2 base = floor(born / cell);
    float id = mod(newest - age, 512.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        float2 c = base + float2(float(i), float(j));
        float3 h = hash32(c + float2(id * 57.0, id * 113.0));
        float2 p = (c + 0.5 + (h.xy - 0.5) * 0.9) * cell;
        float pa = dot(p, p);
        float u = pa / dropArea;
        if (u < WATER || u >= 1.0) continue;
        float now = pa + pushed;
        if (now <= 0.0005 || now >= 1.0) continue;
        // Perfil do anel: cheio no meio, vazio nas beiradas.
        float w = 2.0 * (u - WATER) / (1.0 - WATER) - 1.0;
        float w2 = w * w;
        float profile = 1.0 - w2 * w2 * w2;
        // A tinta rareia conforme se afasta, e nasce aos poucos no centro.
        float fade = (1.0 - smoothstep(0.42, 1.0, now)) * smoothstep(0.0, 0.03, now);
        if (h.z > profile * 0.92 * (0.12 + 0.88 * fade)) continue;
        float2 moved = p * sqrt(now / pa);
        float2 screen = float2(uCenter.x + moved.x * uRadius, uCenter.y + moved.y * uRadius * uSquash);
        ink = max(ink, 1.0 - smoothstep(DOT - 0.5 * uPixel, DOT + 0.5 * uPixel, distance(screen, q)));
      }
    }
  }
  // Cor já multiplicada pela opacidade: onde não há ponto, nada é pintado.
  return half4(half3(uInk) * half(ink), half(ink));
}
`;

/**
 * Cor do tema ("#RRGGBB" ou "#RGB") como r, g, b de 0 a 1, para o uniform
 * `uInk`. Cor em outro formato vira branco, para a tinta não sumir.
 */
export function inkRgb(color: string): number[] {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  const parts = long ? long.slice(1) : short ? short.slice(1).map((c) => c + c) : null;
  if (parts === null) return [1, 1, 1];
  return parts.map((part) => parseInt(part, 16) / 255);
}

// `type`, não `interface`: o Skia pede um objeto indexável pelo nome do uniform.
export type GroundUniforms = {
  uClock: number;
  uTime: number;
  uCenter: number[];
  uRadius: number;
  uSquash: number;
  uPixel: number;
  uInk: number[];
};

/**
 * Uniforms de um quadro. `seconds` é o tempo da cena, `surge` quantas gotas os
 * toques adiantaram, `pixel` o tamanho de um pixel do aparelho em unidades da
 * cena (para a borda dos pontos ficar nítida) e `ink` a cor da tinta (r, g, b
 * de 0 a 1).
 */
export function groundUniforms(seconds: number, surge: number, pixel: number, ink: number[]): GroundUniforms {
  'worklet';
  return {
    uClock: seconds / GROUND.period + surge,
    uTime: seconds,
    uCenter: [GROUND.cx, GROUND.cy],
    uRadius: GROUND.radius,
    uSquash: GROUND.squash,
    uPixel: pixel,
    uInk: ink,
  };
}
