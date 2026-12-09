import { Skia } from '@shopify/react-native-skia';
import { render } from '@testing-library/react-native';

import { themes } from '@/theme/theme';

import { InkField } from './InkField';
import type { InkPlate } from './plate';

function plate(id: string): InkPlate {
  return { id, width: 390, height: 900, scale: 0.45, dot: 1.3, unit: 4, margin: 11, count: 2, groups: [1, 1], dots: [400, 400, 800, 1200] };
}

describe('InkField', () => {
  const original = { make: Skia.Surface.Make, paint: Skia.Paint };
  const drawPoints = jest.fn();
  const setColor = jest.fn();

  beforeEach(() => {
    drawPoints.mockClear();
    setColor.mockClear();
    // Uma superfície de mentira: no Jest o Skia de verdade não existe.
    (Skia.Surface as { Make: unknown }).Make = () => ({
      getCanvas: () => ({ drawPoints }),
      flush: () => undefined,
      makeImageSnapshot: () => ({}),
    });
    (Skia as { Paint: unknown }).Paint = () => ({
      setAntiAlias: () => undefined,
      setColor,
      setStyle: () => undefined,
      setStrokeCap: () => undefined,
      setStrokeWidth: () => undefined,
    });
  });
  afterEach(() => {
    (Skia.Surface as { Make: unknown }).Make = original.make;
    (Skia as { Paint: unknown }).Paint = original.paint;
  });

  test('cobre a caixa inteira, com a opacidade discreta do tema, e não recebe toques', async () => {
    const view = await render(<InkField plate={plate('a')} width={390} height={844} active />);
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    expect(root.props.pointerEvents).toBe('none');
    // Canvas com metade do tamanho, ampliado 2× a partir do centro.
    expect(root.props.style).toMatchObject({
      width: 195,
      height: 422,
      left: 97.5,
      top: 211,
      opacity: themes.dark.inkOpacity,
      transform: [{ scale: 2 }],
    });
    // Os pontos da chapa foram desenhados uma vez (uma chamada por gota), brancos, na imagem que o shader balança e tinge.
    expect(drawPoints).toHaveBeenCalledTimes(2);
    expect(setColor.mock.calls).toEqual([['#FFFFFF'], ['#FFFFFF']]);
  });

  test('a opacidade pode ser outra (o céu da vitrine é um pouco mais forte)', async () => {
    const view = await render(<InkField plate={plate('b')} width={390} height={176} active opacity={0.45} />);
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    expect(root.props.style).toMatchObject({ opacity: 0.45 });
  });

  test('a tinta de um card: nítida, do tamanho do card, com a cor de cada gota e sem a opacidade do fundo', async () => {
    const view = await render(
      <InkField
        plate={plate('card')}
        width={173}
        height={173}
        active
        opacity={1}
        colors={['#3D7BFF', '#9B5CFF']}
        sway={{ amplitude: 3, scale: 1 / 120 }}
        noiseSpeed={0.6}
        phase={12}
        cover
        crisp
      />,
    );
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    // Canvas com todos os pontos da tela, sem ampliar.
    expect(root.props.style).toMatchObject({ width: 173, height: 173, left: 0, top: 0, opacity: 1, transform: [{ scale: 1 }] });
    expect(setColor.mock.calls).toEqual([['#3D7BFF'], ['#9B5CFF']]);
  });

  test('caixa sem tamanho não desenha nada', async () => {
    const view = await render(<InkField plate={plate('c')} width={0} height={0} active />);
    expect(view.toJSON()).toBeNull();
    expect(drawPoints).not.toHaveBeenCalled();
  });

  test('se o aparelho recusar a superfície, fica sem tinta em vez de quebrar e, no Expo Go, diz o motivo', async () => {
    (Skia.Surface as { Make: unknown }).Make = () => null;
    const view = await render(<InkField plate={plate('d')} width={390} height={844} active />);
    expect(view.getByText(/^Tinta: superfície .*recusada/)).toBeTruthy();
    expect(drawPoints).not.toHaveBeenCalled();
  });
});
