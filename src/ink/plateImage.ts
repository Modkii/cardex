import { PaintStyle, PointMode, Skia, StrokeCap, type SkImage } from '@shopify/react-native-skia';

import { plateRaster, type InkPlate, type PlateRasterOptions } from './plate';

export interface DrawnPlate {
  /** Os pontos da chapa sobre transparente: brancos (a cor vem do shader) ou já nas cores pedidas. */
  image: SkImage;
  /** Onde o canto da caixa fica dentro da imagem, em texels. */
  origin: number;
}

export interface PlateImageOptions extends PlateRasterOptions {
  /** A cor de cada gota, em rodízio. Sem isso, a chapa sai branca e o shader dá a cor. */
  colors?: string[];
}

/**
 * Teto das imagens guardadas, em texels (4 bytes cada): 8 milhões são 32 MB.
 * Cabem os dois fundos, o céu, os quadros das seis raridades e alguns cards
 * abertos; depois disso sai a imagem usada há mais tempo.
 */
export const PLATE_CACHE_TEXELS = 8_000_000;

const WHITE = ['#FFFFFF'];
/** Na ordem de uso: a primeira chave é a usada há mais tempo. */
const cache = new Map<string, { drawn: DrawnPlate | null; texels: number }>();
let cached = 0;
/** Por que a última tentativa de cada chapa falhou. Sai quando ela dá certo. */
const failures = new Map<string, string>();

function plateKey(plate: InkPlate, width: number, height: number, texels: number, options: PlateImageOptions): string {
  const colors = options.colors && options.colors.length > 0 ? options.colors : WHITE;
  return [plate.id, Math.round(width), Math.round(height), texels, options.cover === true, options.sway ?? '', colors.join()].join('/');
}

/**
 * A imagem de uma chapa para uma caixa, com `texels` texels por ponto de tela.
 * É desenhada uma vez por chapa, tamanho e cores (são milhares de pontos) e
 * depois só reaproveitada. Null se a chapa não tiver ponto na caixa ou se o
 * aparelho recusar a superfície. Uma falha não fica guardada: a próxima vez
 * que a tinta montar, ela tenta de novo (`whyNoPlate` diz o motivo).
 */
export function plateImage(
  plate: InkPlate,
  width: number,
  height: number,
  texels: number,
  options: PlateImageOptions = {},
): DrawnPlate | null {
  const colors = options.colors && options.colors.length > 0 ? options.colors : WHITE;
  const key = plateKey(plate, width, height, texels, options);
  const hit = cache.get(key);
  if (hit !== undefined) {
    // Volta para o fim da fila: é a usada mais recentemente.
    cache.delete(key);
    cache.set(key, hit);
    return hit.drawn;
  }

  const raster = plateRaster(plate, { width, height }, texels, options);
  const result = draw(raster, texels, colors);
  if (typeof result === 'string') {
    failures.set(key, result);
    return null;
  }
  failures.delete(key);
  const drawn = result;
  const size = drawn === null ? 0 : raster.width * raster.height;
  cache.set(key, { drawn, texels: size });
  cached += size;
  for (const [oldest, entry] of cache) {
    if (cached <= PLATE_CACHE_TEXELS || oldest === key) break;
    cache.delete(oldest);
    cached -= entry.texels;
  }
  return drawn;
}

/** Por que a chapa não foi desenhada na última tentativa, ou null se não falhou (ou se não tem ponto na caixa). */
export function whyNoPlate(
  plate: InkPlate,
  width: number,
  height: number,
  texels: number,
  options: PlateImageOptions = {},
): string | null {
  return failures.get(plateKey(plate, width, height, texels, options)) ?? null;
}

/** A imagem, null se não há ponto na caixa, ou o motivo da falha. */
function draw(raster: ReturnType<typeof plateRaster>, texels: number, colors: string[]): DrawnPlate | null | string {
  if (raster.groups.every((points) => points.length === 0)) return null;
  try {
    const surface = Skia.Surface.Make(raster.width, raster.height);
    if (surface === null) return `superfície de ${raster.width}×${raster.height} recusada`;
    const canvas = surface.getCanvas();
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    // Cada ponto é um quadradinho, como no portfólio (lá o ponto só vira círculo acima de 2,5 px do aparelho).
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeCap(StrokeCap.Square);
    paint.setStrokeWidth(raster.dot);
    raster.groups.forEach((points, drop) => {
      if (points.length === 0) return;
      paint.setColor(Skia.Color(colors[drop % colors.length] ?? '#FFFFFF'));
      canvas.drawPoints(PointMode.Points, points, paint);
    });
    surface.flush();
    return { image: surface.makeImageSnapshot(), origin: raster.margin * texels };
  } catch (error) {
    console.warn('Suminagashi: não deu para desenhar a chapa de tinta neste aparelho.', error);
    return `erro ao desenhar: ${error instanceof Error ? error.message : String(error)}`;
  }
}
