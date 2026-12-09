/**
 * Uma chapa de tinta: os pontos do suminagashi do portfólio, já marmorizados,
 * como numa folha que tirou a tinta da água. Quem gera é `npm run ink:build`
 * (a simulação de `scripts/ink/`), e o app só desenha: o Skia do Expo Go não
 * roda a simulação de partículas que o portfólio roda no navegador.
 */

/** Do portfólio: a água balança 18 px, num ruído de 1/700 px. */
export const SWAY_AMP = 18;
export const SWAY_SCALE = 1 / 700;

export interface InkPlate {
  id: string;
  /** Caixa para a qual a chapa foi feita, em pontos de tela. */
  width: number;
  height: number;
  /** Quanto a tinta do portfólio foi encolhida: pontos de tela por px de lá. */
  scale: number;
  /** Lado de cada ponto de tinta, em pontos de tela. */
  dot: number;
  /** Partes por ponto de tela nas coordenadas de `dots`. */
  unit: number;
  /** Até onde há tinta gravada em volta da caixa, em pontos de tela: é o que o balanço pode trazer para dentro. */
  margin: number;
  count: number;
  /** Quantos pontos vieram de cada gota, na ordem de `dots`. No Mítico, cada gota tem uma cor. */
  groups: number[];
  /** x0, y0, x1, y1…: inteiros, em 1/`unit` de ponto de tela. */
  dots: number[];
  /** Só nas chapas da tinta ao vivo: a tinta é a da página do portfólio quando ela aparece, antes da gota principal. */
  live?: LivePlate;
}

/** O que a tinta ao vivo precisa para continuar a simulação de onde a chapa parou (`liveInk.ts`). */
export interface LivePlate {
  /** A gota principal, que abre ao vivo: centro em pontos de tela da caixa, e tamanho (1 é a faixa de 140 px). */
  hero: { x: number; y: number; scale: number };
  /** O canto da caixa na água do portfólio, em px de lá: de onde vem a corrente. */
  water: { x: number; y: number };
  /** Pontos de tinta por 10 × 10 pontos de tela, para as gotas novas saírem como as da chapa. */
  density: number;
  seed: number;
}

/** O balanço da água do portfólio, em pontos de tela, para uma tinta encolhida por `scale`. */
export function portfolioSway(scale: number): { amplitude: number; scale: number } {
  return { amplitude: SWAY_AMP * scale, scale: SWAY_SCALE / scale };
}

/**
 * A tinta do mostruário balança mais que a do portfólio: o Gabriel achou que ela
 * parecia parada depois de assentar (2026-12-09: "mais rápidos para não dar a
 * impressão de estarem parados"). Em relação ao portfólio: `amplitude` vezes mais
 * longe, ondas `detail` vezes menores (cada parte da caixa anda para um lado) e
 * o tempo do ruído `speed` vezes mais rápido. Dá uns 5 pontos por segundo; a do
 * portfólio anda menos de meio.
 */
export const SHOWCASE_SWAY = { amplitude: 1.6, detail: 1.5, speed: 8 } as const;

/** O balanço da tinta do mostruário, com quanto o tempo do ruído corre mais que no portfólio (`speed`). */
export function showcaseSway(scale: number): { amplitude: number; scale: number; speed: number } {
  const base = portfolioSway(scale);
  return {
    amplitude: base.amplitude * SHOWCASE_SWAY.amplitude,
    scale: base.scale * SHOWCASE_SWAY.detail,
    speed: SHOWCASE_SWAY.speed,
  };
}

/**
 * Quanto a chapa cresce ou encolhe para acompanhar a largura da caixa. Num
 * fundo de tela ela para em 0,75× e 1,5×, para o ponto não sumir nem virar
 * borrão; com `cover` (a tinta de um card) ela cobre a caixa sempre.
 */
export function plateFactor(plate: InkPlate, width: number, cover = false): number {
  const factor = width / plate.width;
  return cover ? factor : Math.min(1.5, Math.max(0.75, factor));
}

export interface PlateRasterOptions {
  /** A chapa cobre a caixa inteira, seja qual for o tamanho (a tinta de um card). */
  cover?: boolean;
  /** Amplitude do balanço, em pontos de tela. Padrão: a do portfólio, encolhida com a tinta. */
  sway?: number;
}

export interface PlateRaster {
  /** Tamanho da imagem, em texels. */
  width: number;
  height: number;
  /** Folga em volta da caixa, em pontos de tela, para a tinta que o balanço traz de fora. */
  margin: number;
  /** Lado do ponto, em texels. */
  dot: number;
  /** Centro de cada ponto, em texels, uma lista por gota. */
  groups: { x: number; y: number }[][];
}

/** O que desenhar na imagem da chapa para uma caixa, com `texels` texels por ponto de tela. */
export function plateRaster(
  plate: InkPlate,
  box: { width: number; height: number },
  texels: number,
  options: PlateRasterOptions = {},
): PlateRaster {
  const factor = plateFactor(plate, box.width, options.cover);
  const sway = options.sway ?? portfolioSway(plate.scale * factor).amplitude;
  const margin = Math.ceil(sway + plate.dot * factor);
  const toPoints = factor / plate.unit;
  // Numa tela larga demais para a chapa esticar (tablet, desktop), ela fica no meio.
  const side = Math.max(0, (box.width - plate.width * factor) / 2);
  const groups: { x: number; y: number }[][] = [];
  let i = 0;
  for (const size of plate.groups) {
    const points: { x: number; y: number }[] = [];
    for (const end = i + size; i < end; i++) {
      const x = side + (plate.dots[i * 2] ?? 0) * toPoints;
      const y = (plate.dots[i * 2 + 1] ?? 0) * toPoints;
      if (x < -margin || y < -margin || x > box.width + margin || y > box.height + margin) continue;
      points.push({ x: (x + margin) * texels, y: (y + margin) * texels });
    }
    groups.push(points);
  }
  return {
    width: Math.ceil((box.width + margin * 2) * texels),
    height: Math.ceil((box.height + margin * 2) * texels),
    margin,
    dot: plate.dot * factor * texels,
    groups,
  };
}

/** A tinta de uma chapa numa tela de `width` pontos de largura, já em pontos de tela. */
export interface PlateOnScreen {
  /** x0, y0, x1, y1…, em pontos de tela. */
  points: Float32Array;
  /** Quanto a chapa cresceu ou encolheu para a tela (`plateFactor`). */
  factor: number;
  /** Quanto a chapa foi empurrada para o meio, numa tela larga demais para ela. */
  side: number;
  /** Pontos de tela por px do portfólio, nesta tela. */
  scale: number;
}

export function plateOnScreen(plate: InkPlate, width: number): PlateOnScreen {
  const factor = plateFactor(plate, width);
  const side = Math.max(0, (width - plate.width * factor) / 2);
  const toPoints = factor / plate.unit;
  const points = new Float32Array(plate.count * 2);
  for (let i = 0; i < plate.count; i++) {
    points[i * 2] = side + (plate.dots[i * 2] ?? 0) * toPoints;
    points[i * 2 + 1] = (plate.dots[i * 2 + 1] ?? 0) * toPoints;
  }
  return { points, factor, side, scale: plate.scale * factor };
}
