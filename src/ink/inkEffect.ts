import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

import { LIVE_SKSL, PLATE_SKSL } from './plateShader';

const cache = new Map<string, SkRuntimeEffect | null>();

function compiled(source: string, what: string): SkRuntimeEffect | null {
  if (!cache.has(source)) {
    const effect = Skia.RuntimeEffect.Make(source);
    if (effect === null) console.warn(`Suminagashi: o shader ${what} não compilou neste aparelho.`);
    cache.set(source, effect);
  }
  return cache.get(source) ?? null;
}

/** O shader das chapas de tinta (os fundos e a tinta dos cards), compilado uma vez por sessão; null se o aparelho recusar. */
export function plateEffect(): SkRuntimeEffect | null {
  return compiled(PLATE_SKSL, 'da chapa de tinta');
}

/** O shader da tinta ao vivo da aba Cardex, compilado uma vez por sessão; null se o aparelho recusar. */
export function liveEffect(): SkRuntimeEffect | null {
  return compiled(LIVE_SKSL, 'da tinta ao vivo');
}
