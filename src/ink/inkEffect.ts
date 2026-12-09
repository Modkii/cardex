import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

import { PLATE_SKSL } from './plateShader';

const cache = new Map<string, SkRuntimeEffect | null>();

function compiled(source: string, what: string): SkRuntimeEffect | null {
  if (!cache.has(source)) {
    const effect = Skia.RuntimeEffect.Make(source);
    if (effect === null) console.warn(`Suminagashi: o shader ${what} não compilou neste aparelho.`);
    cache.set(source, effect);
  }
  return cache.get(source) ?? null;
}

/** O shader das chapas de tinta (a tinta dos cards e a da borda do nível), compilado uma vez por sessão; null se o aparelho recusar. */
export function plateEffect(): SkRuntimeEffect | null {
  return compiled(PLATE_SKSL, 'da chapa de tinta');
}
