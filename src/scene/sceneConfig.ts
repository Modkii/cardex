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

/** O que o gerador grava para cada veículo em `src/scene/data/<id>.json`. */
export interface SceneVehicleData {
  id: string;
  count: number;
  /** Trios x × 20, y × 20, tamanho × 100, já na ordem da troca. */
  dots: number[];
  /** O recorte do carro em preto (PNG em base64) e onde ele fica na cena. */
  silhouette: { png: string; x: number; y: number; width: number; height: number };
}

/**
 * Quanto do alto da cena fica fora da tela Cardex. O carro mais alto começa em
 * `baseY - maxHeight` (64), então o corte só tira céu vazio e o começo do
 * esmaecimento da tinta. Assim a página cabe sem rolar (pedido do Gabriel, 2026-12-09).
 */
export const SCENE_CROP_TOP = 44;

/** A parte da cena que aparece: `cropTop` pontos escondidos em cima e a altura que sobra. */
export function sceneWindow(screenWidth: number): { cropTop: number; height: number } {
  const { scale } = sceneLayout(screenWidth);
  return { cropTop: SCENE_CROP_TOP * scale, height: (SCENE_HEIGHT - SCENE_CROP_TOP) * scale };
}

/** Tamanho da cena numa tela com esta largura. */
export function sceneLayout(screenWidth: number): { scale: number; width: number; height: number } {
  const scale = screenWidth / SCENE_WIDTH;
  return { scale, width: screenWidth, height: SCENE_HEIGHT * scale };
}
