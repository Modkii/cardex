import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

import { PLATE_SKSL } from './plateShader';

let cache: SkRuntimeEffect | null | undefined;

/**
 * O shader das chapas de tinta (os fundos, o céu da vitrine e a tinta dos
 * cards), compilado uma vez por sessão; null se o aparelho recusar.
 */
export function plateEffect(): SkRuntimeEffect | null {
  if (cache === undefined) {
    cache = Skia.RuntimeEffect.Make(PLATE_SKSL);
    if (cache === null) console.warn('Suminagashi: o shader da chapa de tinta não compilou neste aparelho.');
  }
  return cache;
}
