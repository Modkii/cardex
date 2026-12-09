import { Skia } from '@shopify/react-native-skia';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import { processColor } from 'react-native';

import { themes } from '@/theme/theme';

import { INK_FADE, LiveInkBackdrop, type LiveInkBackdropProps, type LiveInkHandle } from './LiveInkBackdrop';
import type { InkPlate } from './plate';

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

/** Uma chapa ao vivo pequena e rala: dois pontos de tinta e a gota principal por abrir. */
function livePlate(live = true): InkPlate {
  return {
    id: 'mostruario',
    width: 390,
    height: 330,
    scale: 0.45,
    dot: 1.3,
    unit: 4,
    margin: 48,
    count: 2,
    groups: [2, 0],
    dots: [400, 400, 800, 1200],
    ...(live ? { live: { hero: { x: 250, y: 200, scale: 1.3 }, water: { x: 100, y: 100 }, density: 2, seed: 1 } } : {}),
  };
}

/** A tinta fica escondida do leitor de tela (é decoração): as buscas precisam olhar o que está escondido. */
const HIDDEN = { includeHiddenElements: true };

/** A tinta na caixa da cena do mostruário (390 × 330 pontos). */
function Ink(props: Partial<LiveInkBackdropProps>) {
  return <LiveInkBackdrop plate={livePlate()} width={390} height={330} {...props} />;
}

describe('LiveInkBackdrop', () => {
  const original = { fromBytes: Skia.Data.fromBytes, makeImage: Skia.Image.MakeImage };
  const disposed: number[] = [];
  let made = 0;
  const makeImage = jest.fn(() => {
    const id = ++made;
    return { id, dispose: () => disposed.push(id) };
  });
  const fromBytes = jest.fn((bytes: Uint8Array) => ({ bytes, dispose: () => undefined }));

  beforeEach(() => {
    jest.useFakeTimers();
    mockFocused = true;
    made = 0;
    disposed.length = 0;
    makeImage.mockClear();
    fromBytes.mockClear();
    (Skia.Image as { MakeImage: unknown }).MakeImage = makeImage;
    (Skia.Data as { fromBytes: unknown }).fromBytes = fromBytes;
  });
  afterEach(async () => {
    // Desmonta ainda com o relógio de mentira, para o Reanimated soltar o relógio do balanço dentro do teste.
    await cleanup();
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    (Skia.Image as { MakeImage: unknown }).MakeImage = original.makeImage;
    (Skia.Data as { fromBytes: unknown }).fromBytes = original.fromBytes;
  });

  test('cobre a caixa da cena, atrás do carro, sem receber toques, com a opacidade do tema ou a pedida', async () => {
    const view = await render(<Ink />);
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    expect(root.props.pointerEvents).toBe('none');
    expect(root.props.style).toMatchObject({ position: 'absolute', left: 0, top: 0, width: 390, height: 330, overflow: 'hidden' });
    const field = root.children?.[0];
    if (field === undefined || typeof field === 'string') throw new Error('esperava a tinta');
    // Um canvas com metade dos pontos da caixa, ampliado 2× a partir do centro.
    expect(field.props.style).toMatchObject({ width: 195, height: 165, opacity: themes.dark.inkOpacity, transform: [{ scale: 2 }] });
    await view.rerender(<Ink opacity={0.45} />);
    expect(screen.getByTestId('live-ink', HIDDEN).props.style).toMatchObject({ opacity: 0.45 });
    // O primeiro quadro: uma imagem de um canal só, com a cobertura de tinta de cada texel.
    const calls = makeImage.mock.calls as unknown as [{ colorType: number; alphaType: number; width: number; height: number }, unknown, number][];
    const [info, , rowBytes] = calls[0] ?? [];
    expect(info).toMatchObject({ colorType: 1, alphaType: 2 });
    expect(rowBytes).toBe(info?.width);
    expect(fromBytes.mock.calls[0]?.[0]).toHaveLength((info?.width ?? 0) * (info?.height ?? 0));
  });

  test('a tinta some nas bordas de cima e de baixo da caixa, no fundo da tela', async () => {
    await render(<Ink />);
    const top = screen.getByTestId('live-ink-fade-top', HIDDEN);
    const bottom = screen.getByTestId('live-ink-fade-bottom', HIDDEN);
    // O gradiente recebe as cores já convertidas para o lado nativo.
    const { bg, bgClear } = themes.dark.colors;
    expect(top.props.colors).toEqual([processColor(bg), processColor(bgClear)]);
    expect(bottom.props.colors).toEqual([processColor(bgClear), processColor(bg)]);
    expect(top.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ height: 330 * INK_FADE.top })]));
    expect(bottom.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ top: 330 * INK_FADE.bottom })]));
  });

  test('só começa a água quando pedem (depois que o carro aparece): antes disso, nem um quadro', async () => {
    const view = await render(<Ink start={false} />);
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(makeImage).not.toHaveBeenCalled();
    expect(screen.queryByTestId('live-ink', HIDDEN)).toBeNull();
    await view.rerender(<Ink start />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(makeImage.mock.calls.length).toBeGreaterThan(5);
  });

  test('com a cena fora da vista (página rolada, painel por cima), a tinta para onde estava', async () => {
    const view = await render(<Ink />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    const frames = makeImage.mock.calls.length;
    await view.rerender(<Ink visible={false} />);
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(makeImage.mock.calls.length).toBe(frames);
  });

  test('com a tela à vista, a gota principal abre ao vivo, quadro a quadro; fora dela, a tinta para onde estava', async () => {
    const view = await render(<Ink />);
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });
    const frames = makeImage.mock.calls.length;
    expect(frames).toBeGreaterThan(10);
    // As imagens antigas são liberadas: só as últimas ficam guardadas.
    expect(disposed.length).toBeGreaterThan(frames - 5);
    mockFocused = false;
    await view.rerender(<Ink />);
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(makeImage.mock.calls.length).toBe(frames);
  });

  test('um toque solta uma gota e a rolagem acorda a água, mesmo com ela parada', async () => {
    const ref = createRef<LiveInkHandle>();
    await render(<Ink ref={ref} />);
    // A água assenta em cerca de meio minuto; depois disso, nenhum quadro novo.
    await act(async () => {
      jest.advanceTimersByTime(90_000);
    });
    const still = makeImage.mock.calls.length;
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(makeImage.mock.calls.length).toBe(still);
    await act(async () => {
      ref.current?.drop(100, 300, 1);
      jest.advanceTimersByTime(500);
    });
    const afterDrop = makeImage.mock.calls.length;
    expect(afterDrop).toBeGreaterThan(still + 5);
    await act(async () => {
      jest.advanceTimersByTime(90_000);
    });
    const settled = makeImage.mock.calls.length;
    await act(async () => {
      ref.current?.scroll(2200);
      jest.advanceTimersByTime(200);
    });
    expect(makeImage.mock.calls.length).toBeGreaterThan(settled);
  });

  test('se o aparelho recusar a imagem, a cena fica sem tinta em vez de quebrar', async () => {
    (Skia.Image as { MakeImage: unknown }).MakeImage = () => null;
    const view = await render(<Ink />);
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    expect(root.children ?? []).toHaveLength(0);
  });

  test('uma chapa que não é ao vivo não desenha nada', async () => {
    const view = await render(<Ink plate={livePlate(false)} />);
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    expect(root.children ?? []).toHaveLength(0);
    expect(makeImage).not.toHaveBeenCalled();
  });
});
