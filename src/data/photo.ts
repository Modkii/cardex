import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Lado maior máximo da foto guardada, em pixels. */
export const MAX_PHOTO_EDGE = 1600;
/** Qualidade JPEG da foto guardada. */
export const PHOTO_QUALITY = 0.8;

/** Novo tamanho para caber em `maxEdge` mantendo a proporção, ou null se a foto já cabe (nunca amplia). */
export function computeResize(
  width: number,
  height: number,
  maxEdge: number = MAX_PHOTO_EDGE,
): { width: number; height: number } | null {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return null;
  const scale = maxEdge / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Reduz a foto para o limite (`maxEdge` no lado maior) e reencoda em JPEG. O arquivo devolvido fica no cache do app. */
export async function preparePhoto(
  uri: string,
  maxEdge: number = MAX_PHOTO_EDGE,
): Promise<{ uri: string; width: number; height: number }> {
  const context = ImageManipulator.manipulate(uri);
  const original = await context.renderAsync();
  const size = computeResize(original.width, original.height, maxEdge);
  const image = size ? await context.resize(size).renderAsync() : original;
  const saved = await image.saveAsync({ compress: PHOTO_QUALITY, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
