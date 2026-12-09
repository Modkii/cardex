import { PaintStyle, PointMode, Skia, StrokeCap } from '@shopify/react-native-skia';

import type { InkPlate } from './plate';
import { PLATE_CACHE_TEXELS, plateImage, whyNoPlate } from './plateImage';

/** Três pontos de duas gotas; o terceiro fica abaixo de uma caixa de 844 de altura. */
function plate(id: string): InkPlate {
  return {
    id,
    width: 390,
    height: 900,
    scale: 0.5,
    dot: 1.3,
    unit: 4,
    margin: 12,
    count: 3,
    groups: [1, 2],
    dots: [0, 0, 780, 1800, 1560, 3600],
  };
}

/** Uma superfície de mentira, que anota o que foi desenhado nela. */
function fakeSkia() {
  const drawPoints = jest.fn();
  const paint = { setAntiAlias: jest.fn(), setColor: jest.fn(), setStyle: jest.fn(), setStrokeCap: jest.fn(), setStrokeWidth: jest.fn() };
  const make = jest.fn((_width: number, _height: number) => ({
    getCanvas: () => ({ drawPoints }),
    flush: jest.fn(),
    makeImageSnapshot: () => ({ width: () => 1, height: () => 1 }),
  }));
  const original = { make: Skia.Surface.Make, paint: Skia.Paint };
  (Skia.Surface as { Make: unknown }).Make = make;
  (Skia as { Paint: unknown }).Paint = () => paint;
  return {
    drawPoints,
    paint,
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
    const drawn = plateImage(plate('a'), 390, 844, 1.5);
    expect(drawn).not.toBeNull();
    // Margem de 11 pontos de tela em volta da caixa (o balanço mais um ponto), a 1,5 texel por ponto.
    expect(drawn?.origin).toBeCloseTo(16.5);
    expect(skia.make).toHaveBeenCalledWith(Math.ceil(412 * 1.5), Math.ceil(866 * 1.5));

    // Uma chamada por gota que tem ponto na caixa; o terceiro ponto fica abaixo dela e não entra.
    expect(skia.drawPoints).toHaveBeenCalledTimes(2);
    const [mode, first] = skia.drawPoints.mock.calls[0] as [number, { x: number; y: number }[]];
    const [, second] = skia.drawPoints.mock.calls[1] as [number, { x: number; y: number }[]];
    expect(mode).toBe(PointMode.Points);
    expect(first).toEqual([{ x: 16.5, y: 16.5 }]);
    expect(second).toEqual([{ x: 16.5 + 195 * 1.5, y: 16.5 + 450 * 1.5 }]);
    expect(skia.paint.setStyle).toHaveBeenCalledWith(PaintStyle.Stroke);
    expect(skia.paint.setStrokeCap).toHaveBeenCalledWith(StrokeCap.Square);
    expect(skia.paint.setStrokeWidth).toHaveBeenCalledWith(1.3 * 1.5);
  });

  test('sem cores, a chapa sai branca (a cor vem depois, do tema)', () => {
    plateImage(plate('branca'), 390, 844, 1.5);
    expect(skia.paint.setColor.mock.calls).toEqual([['#FFFFFF'], ['#FFFFFF']]);
  });

  test('com cores, cada gota leva a sua, em rodízio (o Mítico alterna quatro)', () => {
    const many: InkPlate = { ...plate('mitico'), count: 3, groups: [1, 1, 1], dots: [0, 0, 40, 40, 80, 80] };
    plateImage(many, 390, 844, 1, { colors: ['#3D7BFF', '#9B5CFF'] });
    expect(skia.paint.setColor.mock.calls).toEqual([['#3D7BFF'], ['#9B5CFF'], ['#3D7BFF']]);
  });

  test('a mesma chapa na mesma caixa, com as mesmas cores, é desenhada uma vez só', () => {
    const p = plate('repetida');
    const first = plateImage(p, 300, 600, 1);
    expect(plateImage(p, 300, 600, 1)).toBe(first);
    expect(skia.make).toHaveBeenCalledTimes(1);
    plateImage(p, 320, 600, 1);
    plateImage(p, 300, 600, 1, { colors: ['#D7263D'] });
    plateImage(p, 300, 600, 1, { cover: true, sway: 3 });
    expect(skia.make).toHaveBeenCalledTimes(4);
  });

  test('num card a chapa cobre a caixa inteira e a margem é a do balanço dele', () => {
    const drawn = plateImage(plate('card'), 780, 1800, 1, { cover: true, sway: 4.2 });
    // A chapa em dobro: ponto de 2,6, margem de 4,2 + 2,6 arredondada para cima.
    expect(skia.paint.setStrokeWidth).toHaveBeenCalledWith(2.6);
    expect(drawn?.origin).toBe(7);
    expect(skia.make).toHaveBeenCalledWith(780 + 14, 1800 + 14);
  });

  test('chapa sem ponto na caixa não desenha nada', () => {
    const empty: InkPlate = { ...plate('vazia'), count: 0, groups: [], dots: [] };
    expect(plateImage(empty, 390, 844, 1.5)).toBeNull();
    expect(skia.drawPoints).not.toHaveBeenCalled();
  });

  test('se o aparelho recusar a superfície, fica sem tinta em vez de quebrar', () => {
    skia.make.mockReturnValueOnce(null as never);
    expect(plateImage(plate('recusada'), 390, 844, 1.5)).toBeNull();
  });

  test('se o desenho falhar, fica sem tinta em vez de quebrar', () => {
    skia.drawPoints.mockImplementationOnce(() => {
      throw new Error('falhou');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(plateImage(plate('quebrada'), 390, 844, 1.5)).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('superfície recusada não fica guardada: a próxima vez tenta de novo, e o motivo fica anotado até dar certo', () => {
    skia.make.mockReturnValueOnce(null as never);
    const recusada = plate('recusada-uma-vez');
    expect(plateImage(recusada, 390, 844, 1.5)).toBeNull();
    expect(whyNoPlate(recusada, 390, 844, 1.5)).toMatch(/superfície .*recusada/);
    expect(plateImage(recusada, 390, 844, 1.5)).not.toBeNull();
    expect(skia.make).toHaveBeenCalledTimes(2);
    expect(whyNoPlate(recusada, 390, 844, 1.5)).toBeNull();
  });

  test('desenho que falha não fica guardado: a próxima vez tenta de novo, com o erro anotado', () => {
    skia.drawPoints.mockImplementationOnce(() => {
      throw new Error('sem memória');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const quebrada = plate('quebrada-uma-vez');
    expect(plateImage(quebrada, 390, 844, 1.5)).toBeNull();
    expect(whyNoPlate(quebrada, 390, 844, 1.5)).toMatch(/sem memória/);
    expect(plateImage(quebrada, 390, 844, 1.5)).not.toBeNull();
    warn.mockRestore();
  });

  test('chapa sem ponto na caixa não é falha: não há motivo a mostrar', () => {
    const empty: InkPlate = { ...plate('vazia-sem-motivo'), count: 0, groups: [], dots: [] };
    expect(plateImage(empty, 390, 844, 1.5)).toBeNull();
    expect(whyNoPlate(empty, 390, 844, 1.5)).toBeNull();
  });

  test('as imagens guardadas têm teto: passando dele, as usadas há mais tempo saem', () => {
    const big = plate('grande');
    // Cada imagem tem pouco mais de 1/3 do teto: a quarta empurra a primeira para fora.
    const side = Math.floor(Math.sqrt(PLATE_CACHE_TEXELS / 3));
    const first = plateImage(big, side, side, 1, { sway: 0 });
    plateImage(big, side + 1, side, 1, { sway: 0 });
    // Usada de novo, a primeira volta a ser a mais recente.
    expect(plateImage(big, side, side, 1, { sway: 0 })).toBe(first);
    plateImage(big, side + 2, side, 1, { sway: 0 });
    expect(skia.make).toHaveBeenCalledTimes(3);
    expect(plateImage(big, side, side, 1, { sway: 0 })).toBe(first);
    // A segunda saiu: pedir de novo desenha de novo.
    plateImage(big, side + 1, side, 1, { sway: 0 });
    expect(skia.make).toHaveBeenCalledTimes(4);
  });
});
