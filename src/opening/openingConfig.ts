/**
 * Medidas e tempos da abertura do app (spec, seção 13): os pontos formam a
 * logo e viram o primeiro carro do mostruário.
 */

/**
 * A logo mora numa caixa de 390 de largura, como a cena (`SCENE_WIDTH`), com o
 * carro de 320 centrado: 82% da largura da tela.
 */
export const LOGO_BOX = { width: 390, carWidth: 320 } as const;

/** Tamanho do ponto cheio da logo: raio 0,82 unidades (`DOT_RADIUS` × 1,17), o mesmo das imagens. */
export const LOGO_DOT_SIZE = 1.17;

/** O que `npm run logo:build` grava em `src/opening/data/logo.json`. */
export interface LogoData {
  count: number;
  /** Altura da logo, em unidades. */
  height: number;
  /** Trios x × 20, y × 20, tamanho × 100, na ordem da troca (`orderForMorph`). */
  dots: number[];
}
