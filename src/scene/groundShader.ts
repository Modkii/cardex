// O chão e o céu do mostruário, num shader só: embaixo do veículo, anéis de suminagashi feitos de
// pontos, em perspectiva; em cima, pontos soltos que piscam devagar. Os dois reagem à troca de
// veículo: o chão ganha uma gota a mais, que empurra os anéis para fora, e uma onda sai do carro e
// passa pelos pontos do céu. O fundo é transparente e os pontos saem na cor do tema.

/** O chão, em unidades da cena (390 × 330). */
export const GROUND = {
  /** Centro dos anéis: embaixo do veículo. */
  cx: 195,
  cy: 206,
  /** Raio do chão na horizontal. */
  radius: 310,
  /** Achatamento vertical, que dá a perspectiva. */
  squash: 0.24,
  /** Quantas gotas cabem no chão ao mesmo tempo. */
  rings: 6,
  /** Segundos entre uma gota e a seguinte. */
  period: 5.2,
} as const;

export const GROUND_SKSL = `
uniform float uClock;
uniform float uTime;
uniform float uPulse;
uniform float2 uCenter;
uniform float uRadius;
uniform float uSquash;
uniform float uPixel;
uniform float3 uInk;

const float RINGS = ${GROUND.rings.toFixed(1)};
const float WATER = 0.36;
const float CELL = 5.2;
const float DOT = 0.6;

const float STAR_CELL = 20.0;
const float STAR_LIMIT = 150.0;
// A onda da troca: vai do carro até REACH, e mexe nos pontos a menos de WAVE da frente dela.
// Com o pulso em 0 ou em 1, a frente fica a mais de WAVE de qualquer ponto do céu: céu em repouso.
const float REACH = 335.0;
const float WAVE = 45.0;
const float PUSH = 2.0;
const float GROW = 1.2;

float3 hash32(float2 p) {
  float3 p3 = fract(float3(p.xyx) * float3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

// Um ponto em pouco mais da metade das células do céu, piscando devagar. Quando a onda da troca
// passa por ele, o ponto vai para fora, cresce e acende; depois volta.
float stars(float2 xy) {
  if (xy.y > STAR_LIMIT) return 0.0;
  float2 cell = floor(xy / STAR_CELL);
  float3 h = hash32(cell + float2(7.0, 113.0));
  if (h.z > 0.55) return 0.0;
  float3 k = hash32(cell + float2(91.0, 17.0));
  // Longe da borda da célula, para o ponto empurrado e crescido continuar dentro dela.
  float2 pos = (cell + 0.2 + 0.6 * h.xy) * STAR_CELL;
  float2 away = pos - uCenter;
  float far = length(away);
  float hit = 1.0 - smoothstep(0.0, WAVE, abs(far - uPulse * REACH));
  pos += away / max(far, 1.0) * PUSH * hit;
  float radius = 0.7 * (0.4 + 0.8 * k.x) * (1.0 + GROW * hit);
  float twinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.3 + 0.9 * k.y) + 6.2832 * k.z));
  float glow = mix(twinkle, 1.0, hit);
  return glow * (1.0 - smoothstep(radius - 0.5 * uPixel, radius + 0.5 * uPixel, distance(xy, pos)));
}

half4 main(float2 xy) {
  float ink = stars(xy);

  // A água balança devagar: os anéis ondulam sem sair do lugar.
  float2 q = xy;
  q.x -= 3.2 * sin(uTime * 0.5 + xy.y * 0.045) + 1.6 * sin(uTime * 0.83 + xy.x * 0.03);
  q.y -= 1.3 * cos(uTime * 0.42 + xy.x * 0.035);

  // O chão é um círculo visto de lado; A é a área até o centro, de 0 a 1.
  float2 g = float2((q.x - uCenter.x) / uRadius, (q.y - uCenter.y) / (uRadius * uSquash));
  float A = dot(g, g);
  if (A > 0.00002 && A < 1.0) {
    // Cada gota ocupa a mesma área e empurra as mais velhas para fora, sem mudar a área delas.
    float dropArea = 1.0 / RINGS;
    float newest = floor(uClock);
    float opened = uClock - newest;
    float age = floor(A / dropArea + 1.0 - opened);
    float pushed = dropArea * (age - 1.0 + opened);
    float a = max(A - pushed, 0.0);
    // Onde este ponto do chão estava quando a gota dele caiu.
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
        // O miolo de cada gota é água limpa; a tinta fica no anel de fora.
        if (u < WATER || u >= 1.0) continue;
        float now = pa + pushed;
        if (now <= 0.0005 || now >= 1.0) continue;
        float w = 2.0 * (u - WATER) / (1.0 - WATER) - 1.0;
        float w2 = w * w;
        float profile = 1.0 - w2 * w2 * w2;
        // Os anéis somem perto da borda do chão e nascem aos poucos no centro.
        float fade = (1.0 - smoothstep(0.42, 1.0, now)) * smoothstep(0.0, 0.03, now);
        if (h.z > profile * 0.92 * (0.12 + 0.88 * fade)) continue;
        float2 moved = p * sqrt(now / pa);
        float2 screen = float2(uCenter.x + moved.x * uRadius, uCenter.y + moved.y * uRadius * uSquash);
        ink = max(ink, 1.0 - smoothstep(DOT - 0.5 * uPixel, DOT + 0.5 * uPixel, distance(screen, q)));
      }
    }
  }
  return half4(half3(uInk) * half(ink), half(ink));
}
`;

/** Cor do tema ("#RRGGBB" ou "#RGB") em r, g, b de 0 a 1. Qualquer outra coisa vira branco. */
export function inkRgb(color: string): number[] {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (short !== null) return short.slice(1).map((digit) => parseInt(digit + digit, 16) / 255);
  if (long !== null) return long.slice(1).map((pair) => parseInt(pair, 16) / 255);
  return [1, 1, 1];
}

export type GroundUniforms = {
  uClock: number;
  uTime: number;
  uPulse: number;
  uCenter: number[];
  uRadius: number;
  uSquash: number;
  uPixel: number;
  uInk: number[];
};

/**
 * Os uniforms do shader.
 * @param seconds tempo da cena, em segundos
 * @param surge gotas que as trocas de veículo adiantaram
 * @param pulse a troca em curso, de 0 (começou) a 1 (terminou ou em repouso)
 * @param pixel tamanho de um pixel do aparelho, em unidades da cena
 * @param ink cor dos pontos (r, g, b de 0 a 1)
 */
export function groundUniforms(
  seconds: number,
  surge: number,
  pulse: number,
  pixel: number,
  ink: number[],
): GroundUniforms {
  'worklet';
  return {
    uClock: seconds / GROUND.period + surge,
    uTime: seconds,
    uPulse: pulse,
    uCenter: [GROUND.cx, GROUND.cy],
    uRadius: GROUND.radius,
    uSquash: GROUND.squash,
    uPixel: pixel,
    uInk: ink,
  };
}
