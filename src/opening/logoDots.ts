/**
 * Os pontos da logo para a abertura (spec, seção 13), gerados por
 * `npm run logo:build` a partir do desenho do Gabriel.
 */
import { COORD_SCALE, DOT_COUNT, SIZE_SCALE } from '@/scene/sceneConfig';

import logoJson from './data/logo.json';
import type { LogoData } from './openingConfig';

/** A logo pronta para desenhar: trios x, y, tamanho em unidades, na ordem da troca. */
export interface LoadedLogo {
  dots: Float32Array;
  height: number;
}

export function loadLogo(data: LogoData): LoadedLogo {
  if (data.count !== DOT_COUNT || data.dots.length !== DOT_COUNT * 3) {
    throw new Error(`Abertura: a logo deveria ter ${DOT_COUNT} pontos. Rode npm run logo:build.`);
  }
  const dots = new Float32Array(data.dots.length);
  for (let i = 0; i < dots.length; i++) dots[i] = data.dots[i] / (i % 3 === 2 ? SIZE_SCALE : COORD_SCALE);
  return { dots, height: data.height };
}

export const LOGO: LoadedLogo = loadLogo(logoJson);
