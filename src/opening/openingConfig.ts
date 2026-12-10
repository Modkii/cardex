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

/**
 * Os tempos da abertura, em segundos. Formar: os pontos escorrem até a logo.
 * Segurar: a logo fica até a sessão ser lida, no mínimo `holdMinS`. Depois, ou
 * os pontos viram o primeiro carro (`morphS`, o tempo da troca da cena) ou se
 * dissolvem (`dissolveS`); a camada preta some em `backdropS`, junto. Com
 * "reduzir movimento", tudo é fade de `reducedFadeS`. Sem a posição da cena até
 * `anchorTimeoutS` depois da sessão, os pontos se dissolvem.
 */
export const OPENING = {
  formS: 1.2,
  holdMinS: 0.5,
  morphS: 1.6,
  dissolveS: 0.8,
  backdropS: 1.0,
  reducedFadeS: 0.4,
  anchorTimeoutS: 1.5,
  /** Quanto cada ponto anda para fora ao se dissolver, em unidades. */
  dissolveDistance: 40,
} as const;

export type OpeningTimes = typeof OPENING;

/** Se a abertura não terminar sozinha até aqui (relógio parado, Skia sem sprite), ela sai. */
export const OPENING_MAX_MS = 8000;
