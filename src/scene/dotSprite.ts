/**
 * O ponto que a cena e a abertura desenham: um sprite (um círculo na cor do
 * texto do tema) e uma transformação por ponto, para um `Atlas` do Skia.
 */
import { FilterMode, MipmapMode, Skia, type SkImage, type SkRSXform, type SkRect } from '@shopify/react-native-skia';

import { DOT_COUNT, DOT_RADIUS } from './sceneConfig';
import { SPARK_COUNT } from './sparks';

/** O maior ponto tem tamanho 1,2 (os do carro vão até 1,12; os da logo, até 1,17): o sprite é desenhado com folga para ele. */
const MAX_DOT_SIZE = 1.2;
export const ATLAS_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };

export interface DotResources {
  sprite: SkImage;
  /** O mesmo retângulo do sprite, uma vez por ponto. */
  sprites: SkRect[];
  transforms: SkRSXform[];
  /** O mesmo para os pontos soltos da troca; começam com tamanho 0 (invisíveis). */
  sparkSprites: SkRect[];
  sparkTransforms: SkRSXform[];
  /** Escala do sprite para um ponto de tamanho 1, e o meio do sprite. */
  unit: number;
  half: number;
}

/**
 * O sprite do ponto (um círculo na cor do texto do tema, do tamanho do maior
 * ponto em pixels do aparelho, para não borrar) e as transformações iniciais,
 * já no primeiro veículo. Null se o Skia não der a superfície.
 */
export function createDotResources(dots: Float32Array, pixelsPerUnit: number, color: string): DotResources | null {
  const radius = Math.max(2, DOT_RADIUS * MAX_DOT_SIZE * pixelsPerUnit);
  const size = Math.ceil(radius * 2) + 2;
  const surface = Skia.Surface.Make(size, size);
  if (surface === null) return null;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  surface.getCanvas().drawCircle(size / 2, size / 2, radius, paint);
  surface.flush();
  const sprite = surface.makeImageSnapshot();

  const unit = DOT_RADIUS / radius;
  const half = size / 2;
  const rect = Skia.XYWHRect(0, 0, size, size);
  const sprites: SkRect[] = new Array<SkRect>(DOT_COUNT).fill(rect);
  const transforms: SkRSXform[] = [];
  for (let i = 0; i < DOT_COUNT; i++) {
    const k = dots[i * 3 + 2] * unit;
    transforms.push(Skia.RSXform(k, 0, dots[i * 3] - k * half, dots[i * 3 + 1] - k * half));
  }
  const sparkSprites: SkRect[] = new Array<SkRect>(SPARK_COUNT).fill(rect);
  const sparkTransforms: SkRSXform[] = [];
  for (let k = 0; k < SPARK_COUNT; k++) sparkTransforms.push(Skia.RSXform(0, 0, 0, 0));
  return { sprite, sprites, transforms, sparkSprites, sparkTransforms, unit, half };
}

