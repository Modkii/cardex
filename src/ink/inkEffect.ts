import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

import { INK_SKSL } from './inkShader';

let effectCache: SkRuntimeEffect | null | undefined;

/** Compila o shader da tinta uma vez por sessão; null se o aparelho recusar. */
export function inkEffect(): SkRuntimeEffect | null {
  if (effectCache === undefined) {
    effectCache = Skia.RuntimeEffect.Make(INK_SKSL);
    if (effectCache === null) console.warn('Suminagashi: o shader da tinta não compilou neste aparelho.');
  }
  return effectCache;
}
