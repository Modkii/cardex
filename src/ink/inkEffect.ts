import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

import { INK_SKSL } from './inkShader';
import { PLATE_SKSL } from './plateShader';

function compileOnce(source: string, what: string): () => SkRuntimeEffect | null {
  let cache: SkRuntimeEffect | null | undefined;
  return () => {
    if (cache === undefined) {
      cache = Skia.RuntimeEffect.Make(source);
      if (cache === null) console.warn(`Suminagashi: o shader ${what} não compilou neste aparelho.`);
    }
    return cache;
  };
}

/** O shader da tinta dos cards, compilado uma vez por sessão; null se o aparelho recusar. */
export const inkEffect = compileOnce(INK_SKSL, 'da tinta');

/** O shader das chapas de tinta (os fundos e o céu da vitrine), compilado uma vez por sessão; null se o aparelho recusar. */
export const plateEffect = compileOnce(PLATE_SKSL, 'da chapa de tinta');
