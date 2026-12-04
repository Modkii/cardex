import { ImageManipulator, type ImageManipulatorContext } from 'expo-image-manipulator';
import { computeResize, MAX_PHOTO_EDGE, PHOTO_QUALITY, preparePhoto } from './photo';

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: { manipulate: jest.fn() },
}));

const manipulate = jest.mocked(ImageManipulator.manipulate);

/** Contexto falso: renderAsync devolve uma imagem com o tamanho original ou o último resize. */
function fakeContext(original: { width: number; height: number }) {
  let size = original;
  const saveAsync = jest.fn(async () => ({ uri: 'file:///cache/saida.jpg', ...size }));
  type FakeContext = { resize: jest.Mock; renderAsync: jest.Mock };
  const context: FakeContext = {
    resize: jest.fn((next: { width?: number | null; height?: number | null }) => {
      size = { width: next.width ?? size.width, height: next.height ?? size.height };
      return context;
    }),
    renderAsync: jest.fn(async () => ({ ...size, saveAsync })),
  };
  manipulate.mockReturnValue(context as unknown as ImageManipulatorContext);
  return { context, saveAsync };
}

beforeEach(() => manipulate.mockReset());

describe('computeResize', () => {
  test('constantes do spec', () => {
    expect(MAX_PHOTO_EDGE).toBe(1600);
    expect(PHOTO_QUALITY).toBe(0.8);
  });

  test('computeResize 4000x3000 → 1600x1200', () => {
    expect(computeResize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  });

  test('computeResize retrato 3000x4000 → 1200x1600', () => {
    expect(computeResize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  test('computeResize 1200x900 → null', () => {
    expect(computeResize(1200, 900)).toBeNull();
  });

  test('lado maior exatamente no limite não redimensiona; um pixel acima redimensiona', () => {
    expect(computeResize(1600, 1200)).toBeNull();
    expect(computeResize(1601, 1200)).toEqual({ width: 1600, height: 1199 });
  });

  test('aceita outro limite', () => {
    expect(computeResize(1000, 500, 100)).toEqual({ width: 100, height: 50 });
  });
});

describe('preparePhoto', () => {
  test('reduz 4000x3000 para 1600x1200 e salva em JPEG com qualidade 0.8', async () => {
    const { context, saveAsync } = fakeContext({ width: 4000, height: 3000 });

    const result = await preparePhoto('file:///fotos/original.jpg');

    expect(manipulate).toHaveBeenCalledWith('file:///fotos/original.jpg');
    expect(context.resize).toHaveBeenCalledWith({ width: 1600, height: 1200 });
    expect(saveAsync).toHaveBeenCalledWith({ compress: 0.8, format: 'jpeg' });
    expect(result).toEqual({ uri: 'file:///cache/saida.jpg', width: 1600, height: 1200 });
  });

  test('não amplia uma foto pequena, só reencoda', async () => {
    const { context, saveAsync } = fakeContext({ width: 1200, height: 900 });

    const result = await preparePhoto('file:///fotos/pequena.png');

    expect(context.resize).not.toHaveBeenCalled();
    expect(saveAsync).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ uri: 'file:///cache/saida.jpg', width: 1200, height: 900 });
  });
});
