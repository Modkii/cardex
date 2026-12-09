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
  count: number;
  /** x0, y0, x1, y1…: inteiros, em 1/`unit` de ponto de tela. */
  dots: number[];
}

/** Quanto a chapa cresce ou encolhe para acompanhar a largura da caixa. */
export function plateFactor(plate: InkPlate, width: number): number {
  return Math.min(1.5, Math.max(0.75, width / plate.width));
}

export interface PlateRaster {
  /** Tamanho da imagem, em texels. */
  width: number;
  height: number;
  /** Folga em volta da caixa, em pontos de tela, para a tinta que o balanço traz de fora. */
  margin: number;
  /** Lado do ponto, em texels. */
  dot: number;
  /** Centro de cada ponto, em texels. */
  points: { x: number; y: number }[];
}

/** O que desenhar na imagem da chapa para uma caixa, com `texels` texels por ponto de tela. */
export function plateRaster(plate: InkPlate, box: { width: number; height: number }, texels: number): PlateRaster {
  const factor = plateFactor(plate, box.width);
  const margin = Math.ceil((SWAY_AMP * plate.scale + plate.dot) * factor);
  const toPoints = factor / plate.unit;
  // Numa tela larga demais para a chapa esticar (tablet, desktop), ela fica no meio.
  const side = Math.max(0, (box.width - plate.width * factor) / 2);
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < plate.count; i++) {
    const x = side + (plate.dots[i * 2] ?? 0) * toPoints;
    const y = (plate.dots[i * 2 + 1] ?? 0) * toPoints;
    if (x < -margin || y < -margin || x > box.width + margin || y > box.height + margin) continue;
    points.push({ x: (x + margin) * texels, y: (y + margin) * texels });
  }
  return {
    width: Math.ceil((box.width + margin * 2) * texels),
    height: Math.ceil((box.height + margin * 2) * texels),
    margin,
    dot: plate.dot * factor * texels,
    points,
  };
}
