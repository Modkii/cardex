/**
 * Fonte de imagem para a foto de uma captura. A URL assinada do Supabase muda a cada abertura do app
 * (o token é novo), então a chave do cache é a URL sem o token: a foto é baixada uma vez por aparelho.
 */
export function photoSource(uri: string | null | undefined): { uri: string; cacheKey: string } | null {
  if (!uri) return null;
  const end = uri.search(/[?#]/);
  return { uri, cacheKey: end === -1 ? uri : uri.slice(0, end) };
}
