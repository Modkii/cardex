import { PaintStyle, PointMode, Skia, StrokeCap } from '@shopify/react-native-skia';

import type { InkPlate } from './plate';
import { plateImage } from './plateImage';

const plate: InkPlate = {
  id: 'teste',
  width: 390,
  height: 900,
  scale: 0.5,
  dot: 1.3,
  unit: 4,
  count: 3,
  dots: [0, 0, 780, 1800, 1560, 3600],
};

/** Uma superfície de mentira, que anota o que foi desenhado nela. */
function fakeSkia() {
  const drawPoints = jest.fn();
  const paint = { setAntiAlias: jest.fn(), setColor: jest.fn(), setStyle: jest.fn(), setStrokeCap: jest.fn(), setStrokeWidth: jest.fn() };
  const image = { width: () => 1, height: () => 1 };
  const make = jest.fn((_width: number, _height: number) => ({
    getCanvas: () => ({ drawPoints }),
    flush: jest.fn(),
    makeImageSnapshot: () => image,
  }));
  const original = { make: Skia.Surface.Make, paint: Skia.Paint };
  (Skia.Surface as { Make: unknown }).Make = make;
  (Skia as { Paint: unknown }).Paint = () => paint;
  return {
    drawPoints,
    paint,
    image,
    make,
    restore: () => {
      (Skia.Surface as { Make: unknown }).Make = original.make;
      (Skia as { Paint: unknown }).Paint = original.paint;
    },
  };
}

describe('plateImage', () => {
  let skia: ReturnType<typeof fakeSkia>;
  beforeEach(() => {
    skia = fakeSkia();
  });
  afterEach(() => skia.restore());

  test('desenha cada ponto da chapa uma vez, como um quadradinho do tamanho do ponto, numa imagem com margem', () => {
    const drawn = plateImage(plate, 390, 844, 1.5);
    expect(drawn?.image).toBe(skia.image);
    // Margem de 11 pontos de tela em volta da caixa (o balanço mais um ponto), a 1,5 texel por ponto.
    expect(drawn?.origin).toBeCloseTo(16.5);
    expect(skia.make).toHaveBeenCalledWith(Math.ceil(412 * 1.5), Math.ceil(866 * 1.5));

    expect(skia.drawPoints).toHaveBeenCalledTimes(1);
    const [mode, points] = skia.drawPoints.mock.calls[0] as [number, { x: number; y: number }[]];
    expect(mode).toBe(PointMode.Points);
    // O terceiro ponto fica abaixo da caixa: não entra.
    expect(points).toEqual([
      { x: 16.5, y: 16.5 },
      { x: 16.5 + 195 * 1.5, y: 16.5 + 450 * 1.5 },
    ]);
    expect(skia.paint.setStyle).toHaveBeenCalledWith(PaintStyle.Stroke);
    expect(skia.paint.setStrokeCap).toHaveBeenCalledWith(StrokeCap.Square);
    expect(skia.paint.setStrokeWidth).toHaveBeenCalledWith(1.3 * 1.5);
  });

  test('a mesma chapa na mesma caixa é desenhada uma vez só', () => {
    const first = plateImage(plate, 300, 600, 1);
    const again = plateImage(plate, 300, 600, 1);
    expect(again).toBe(first);
    expect(skia.make).toHaveBeenCalledTimes(1);
    plateImage(plate, 320, 600, 1);
    expect(skia.make).toHaveBeenCalledTimes(2);
  });

  test('chapa sem ponto na caixa não desenha nada', () => {
    const empty: InkPlate = { ...plate, id: 'vazia', count: 0, dots: [] };
    expect(plateImage(empty, 390, 844, 1.5)).toBeNull();
    expect(skia.drawPoints).not.toHaveBeenCalled();
  });

  test('se o aparelho recusar a superfície, fica sem tinta em vez de quebrar', () => {
    skia.make.mockReturnValueOnce(null as never);
    expect(plateImage({ ...plate, id: 'recusada' }, 390, 844, 1.5)).toBeNull();
  });

  test('se o desenho falhar, fica sem tinta em vez de quebrar', () => {
    skia.drawPoints.mockImplementationOnce(() => {
      throw new Error('falhou');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(plateImage({ ...plate, id: 'quebrada' }, 390, 844, 1.5)).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
