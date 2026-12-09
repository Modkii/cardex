/**
 * Medidas da cena de pontos da tela Cardex (spec, seção 10).
 *
 * Tudo é desenhado numa cena de 390 × 330 e escalado pela largura da tela.
 * O gerador (`npm run scene:build`) e o app usam os mesmos números.
 */

export const SCENE_WIDTH = 390;
export const SCENE_HEIGHT = 330;

/** Todo veículo tem exatamente este número de pontos, para a troca ser ponto a ponto. */
export const DOT_COUNT = 5000;

/** Nos JSONs os pontos são inteiros: posição × 20 e tamanho × 100. */
export const COORD_SCALE = 20;
export const SIZE_SCALE = 100;

/** Raio de um ponto de tamanho 1, em unidades da cena. */
export const DOT_RADIUS = 0.7;

/** Onde o carro fica: cabe nesta caixa, centrado, com o ponto mais baixo em `baseY`. */
export const PLACEMENT = { maxWidth: 350, maxHeight: 172, baseY: 236 } as const;

/**
 * O céu: a faixa acima do chão, atrás do carro, onde fica a tinta do portfólio
 * (`InkField`). `inkScale` encolhe a corrente de gotas do portfólio para ela
 * caber inteira na faixa; de `fadeFrom` (fração da altura) para baixo a tinta
 * some no fundo, antes de encontrar os anéis do chão, e nos primeiros `topFade`
 * ela nasce do fundo, para o balanço não ser cortado pela borda de cima.
 */
export const SKY = { height: 176, inkScale: 0.36, heroAt: 0.48, fadeFrom: 0.58, topFade: 0.08, seed: 11 } as const;

/** O que o gerador grava para cada veículo em `src/scene/data/<id>.json`. */
export interface SceneVehicleData {
  id: string;
  count: number;
  /** Trios x × 20, y × 20, tamanho × 100, já na ordem da troca. */
  dots: number[];
  /** O recorte do carro em preto (PNG em base64) e onde ele fica na cena. */
  silhouette: { png: string; x: number; y: number; width: number; height: number };
}

/** Tamanho do céu, e a escala da tinta dele, numa tela com esta largura. */
export function skyLayout(screenWidth: number): { width: number; height: number; inkScale: number } {
  const scale = screenWidth / SCENE_WIDTH;
  return { width: screenWidth, height: SKY.height * scale, inkScale: SKY.inkScale * scale };
}

/** Tamanho da cena numa tela com esta largura. */
export function sceneLayout(screenWidth: number): { scale: number; width: number; height: number } {
  const scale = screenWidth / SCENE_WIDTH;
  return { scale, width: screenWidth, height: SCENE_HEIGHT * scale };
}
