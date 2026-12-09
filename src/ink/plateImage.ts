import { PaintStyle, PointMode, Skia, StrokeCap, type SkImage } from '@shopify/react-native-skia';

import { plateRaster, type InkPlate } from './plate';

export interface DrawnPlate {
  /** Os pontos da chapa em branco sobre transparente; a cor vem do shader. */
  image: SkImage;
  /** Onde o canto da caixa fica dentro da imagem, em texels. */
  origin: number;
}

const cache = new Map<string, DrawnPlate | null>();

/**
 * A imagem de uma chapa para uma caixa, com `texels` texels por ponto de tela.
 * É desenhada uma vez por chapa e tamanho (são dezenas de milhares de pontos)
 * e depois só reaproveitada. Null se a chapa não tiver ponto na caixa ou se o
 * aparelho recusar a superfície.
 */
export function plateImage(plate: InkPlate, width: number, height: number, texels: number): DrawnPlate | null {
  const key = `${plate.id}/${Math.round(width)}x${Math.round(height)}@${texels}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const drawn = draw(plate, width, height, texels);
  cache.set(key, drawn);
  return drawn;
}

function draw(plate: InkPlate, width: number, height: number, texels: number): DrawnPlate | null {
  const raster = plateRaster(plate, { width, height }, texels);
  if (raster.points.length === 0) return null;
  try {
    const surface = Skia.Surface.Make(raster.width, raster.height);
    if (surface === null) return null;
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color('#FFFFFF'));
    // Cada ponto é um quadradinho, como no portfólio (lá o ponto só vira círculo acima de 2,5 px do aparelho).
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeCap(StrokeCap.Square);
    paint.setStrokeWidth(raster.dot);
    surface.getCanvas().drawPoints(PointMode.Points, raster.points, paint);
    surface.flush();
    return { image: surface.makeImageSnapshot(), origin: raster.margin * texels };
  } catch (error) {
    console.warn('Suminagashi: não deu para desenhar a chapa de tinta neste aparelho.', error);
    return null;
  }
}
