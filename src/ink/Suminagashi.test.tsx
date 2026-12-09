import { Skia } from '@shopify/react-native-skia';
import { render } from '@testing-library/react-native';

import { RARITY_ORDER, rarityMeta } from '@/domain/rarity';

import { INK_PLATES } from './plates';
import { Suminagashi } from './Suminagashi';

type Json = { props: { style: Record<string, unknown> }; children: Json[] | null };

describe('Suminagashi', () => {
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

  async function draw(props: Parameters<typeof Suminagashi>[0]): Promise<Json> {
    const view = await render(<Suminagashi {...props} />);
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    return root as unknown as Json;
  }

  /** Quantos pontos foram desenhados na imagem. */
  function dots(): number {
    return drawPoints.mock.calls.reduce((sum, call) => sum + (call[1] as unknown[]).length, 0);
  }

  test.each(RARITY_ORDER)('%s: a tinta marmorizada do portfólio, do tamanho do card, na cor da raridade', async (rarity) => {
    const root = await draw({ rarity, width: 171, height: 171, animated: true, seed: 0 });
    expect(root.props.style).toMatchObject({ width: 171, height: 171 });
    // Dentro, a tinta nítida e sem a opacidade discreta dos fundos.
    expect(root.children?.[0]?.props.style).toMatchObject({ width: 171, height: 171, opacity: 1, transform: [{ scale: 1 }] });
    expect(dots()).toBeGreaterThan(500);
    const used = new Set(setColor.mock.calls.map((call) => call[0] as string));
    expect([...used].sort()).toEqual([...rarityMeta(rarity).colors].sort());
  });

  test('o card aberto usa a chapa grande: a mesma tinta com mais pontos, não a do quadro esticada', async () => {
    await draw({ rarity: 'raro', width: 173, height: 173, animated: true, seed: 0 });
    const quadro = dots();
    drawPoints.mockClear();
    await draw({ rarity: 'raro', width: 358, height: 358, animated: true, seed: 0 });
    expect(dots()).toBeGreaterThan(quadro * 3);
  });

  test('a borda do nível usa a chapa de anel: bem mais tinta que a do quadro no mesmo tamanho', async () => {
    await draw({ rarity: 'epico', width: 136, height: 136, animated: true, seed: 0 });
    const quadro = dots();
    drawPoints.mockClear();
    await draw({ rarity: 'epico', width: 136, height: 136, animated: true, seed: 0, ring: true });
    expect(dots()).toBeGreaterThan(quadro * 1.5);
    expect(dots()).toBeLessThanOrEqual(INK_PLATES.anelEpico.count);
  });

  test('cada card vira a tinta da raridade de um jeito, para a grade não repetir o mesmo desenho', async () => {
    const upright = await draw({ rarity: 'epico', width: 174, height: 174, animated: true, seed: 0 });
    expect(upright.props.style.transform).toEqual([{ rotate: '0deg' }, { scaleX: 1 }]);
    const turned = await draw({ rarity: 'epico', width: 174, height: 174, animated: true, seed: 1 });
    expect(turned.props.style.transform).toEqual([{ rotate: '90deg' }, { scaleX: 1 }]);
    const mirrored = await draw({ rarity: 'epico', width: 174, height: 174, animated: true, seed: 6 });
    expect(mirrored.props.style.transform).toEqual([{ rotate: '180deg' }, { scaleX: -1 }]);
  });

  test('parada (card fora da tela), a tinta continua desenhada', async () => {
    const root = await draw({ rarity: 'lendario', width: 175, height: 175, animated: false, seed: 3 });
    expect(root.children).toHaveLength(1);
    expect(dots()).toBeGreaterThan(500);
  });

  test('caixa sem tamanho não desenha nada', async () => {
    const view = await render(<Suminagashi rarity="comum" width={0} height={0} animated />);
    expect(drawPoints).not.toHaveBeenCalled();
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    expect(root.children ?? []).toHaveLength(0);
  });
});
