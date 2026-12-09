import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import CardexScreen from '../../src/app/(tabs)/index';
import type { LiveInkBackdropProps } from '../../src/ink/LiveInkBackdrop';
import { INK_PLATES } from '../../src/ink/plates';
import { SCENE_DATA } from '../../src/scene/data';
import { sceneLayout } from '../../src/scene/sceneConfig';
import { AUTO_ADVANCE_MS } from '../../src/scene/useAutoAdvance';
import { loadVehicles } from '../../src/scene/vehicles';
import { makeSighting, renderWithProviders } from '../../src/test/providers';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  // A cena de pontos para de animar quando a tela perde o foco.
  useIsFocused: () => true,
}));

const mockRequestCamera = jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true }));
jest.mock('expo-camera', () => ({ useCameraPermissions: () => [null, mockRequestCamera] }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
}));

// A tinta ao vivo do mostruário: no teste fica só o que a tela entrega a ela e o que ela recebe pelo `ref`.
const mockInk: LiveInkBackdropProps[] = [];
const mockDrop = jest.fn();
const mockScrollInk = jest.fn();
jest.mock('../../src/ink/LiveInkBackdrop', () => {
  const { createElement, useImperativeHandle } = require('react') as typeof import('react');
  const { View } = require('react-native') as typeof import('react-native');
  return {
    LiveInkBackdrop: (props: LiveInkBackdropProps) => {
      mockInk.push(props);
      useImperativeHandle(props.ref, () => ({ drop: mockDrop, scroll: mockScrollInk }));
      return createElement(View, { testID: 'mostruario-ink' });
    },
  };
});
const lastInk = () => mockInk[mockInk.length - 1];

/** O ciclo do mostruário como a cena carrega (os veículos com pontos gerados) e o nome como o rótulo mostra. */
const CYCLE = loadVehicles(SCENE_DATA);
const shownName = (index: number) => CYCLE[index].name.toUpperCase();

beforeEach(() => {
  jest.clearAllMocks();
  mockInk.length = 0;
});

describe('CardexScreen', () => {
  test('com 1 captura de Porsche, a aba Marcas mostra "1 / 4"', async () => {
    await renderWithProviders(<CardexScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 4')).toBeTruthy();
    expect(screen.getByText('Porsche')).toBeTruthy();
    expect(screen.getAllByText('0 / 2')).toHaveLength(2); // Lamborghini e Ferrari, 2 versões cada
  });

  test('o cabeçalho fala em versões capturadas', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('CARDEX · VERSÕES CAPTURADAS')).toBeTruthy();
  });

  test('enquanto as capturas carregam, o título é "Carregando…"', async () => {
    const list = jest.fn(() => new Promise<never>(() => undefined));
    await renderWithProviders(<CardexScreen />, { repository: { list } });
    expect(await screen.findByText('Carregando…')).toBeTruthy();
    expect(screen.queryByText('0 / 8')).toBeNull(); // 8 versões no catálogo de teste
  });

  test('falha ao carregar mostra o aviso; "Tentar de novo" recarrega e mostra o progresso', async () => {
    const list = jest
      .fn()
      .mockRejectedValueOnce(new Error('sem rede'))
      .mockResolvedValueOnce([makeSighting({ generationId: 'porsche-911-993' })]);
    await renderWithProviders(<CardexScreen />, { repository: { list } });
    expect(await screen.findByText('Não foi possível carregar suas capturas. Verifique a conexão.')).toBeTruthy();
    expect(screen.queryByText('Carregando…')).toBeNull();
    await fireEvent.press(screen.getByText('TENTAR DE NOVO'));
    expect(await screen.findByText('1 / 4')).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Não foi possível carregar suas capturas. Verifique a conexão.')).toBeNull();
  });

  test('tocar numa marca abre a tela da marca', async () => {
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByText('Porsche'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/brand/[id]', params: { id: 'porsche' } });
  });

  test('a aba Coleções lista as coleções com progresso e abre a coleção', async () => {
    await renderWithProviders(<CardexScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    await screen.findByText('Porsche');
    await fireEvent.press(screen.getByText('Coleções'));
    expect(await screen.findByText('Esportivos dos anos 90')).toBeTruthy();
    await fireEvent.press(screen.getByText('Esportivos dos anos 90'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/collection/[id]', params: { id: 'anos-90' } }));
  });
});

describe('cena de pontos na tela Cardex', () => {
  test('ao abrir, mostra o Jesko e a classe dele', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('KOENIGSEGG JESKO')).toBeTruthy();
    expect(screen.getByText('HIPERCARRO')).toBeTruthy();
    // A palavra "toque" saiu do rótulo; o toque continua valendo (teste abaixo).
    expect(screen.queryByText(/toque/i)).toBeNull();
    expect(screen.getByLabelText('Koenigsegg Jesko, Hipercarro. Trocar de veículo.')).toBeTruthy();
  });

  test('o toque na cena leva ao próximo veículo, e do último volta ao primeiro', async () => {
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByLabelText(/Trocar de veículo/));
    expect(screen.getByText('FORD BRONCO')).toBeTruthy();
    expect(screen.getByText('OFF-ROAD')).toBeTruthy();
    expect(screen.queryByText('KOENIGSEGG JESKO')).toBeNull();
    for (let i = 2; i < CYCLE.length; i++) {
      await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
      expect(screen.getByText(shownName(i))).toBeTruthy();
    }
    await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
    expect(screen.getByText('KOENIGSEGG JESKO')).toBeTruthy();
  });

  test('os doze carros de 2026-12-09 estão no ciclo, depois do Jesko e do Bronco', () => {
    expect(CYCLE.map((v) => v.id)).toEqual([
      'jesko',
      'bronco',
      'vantage',
      'wrx-sti',
      'gt-r',
      'gt-63-s',
      'cayenne',
      'gt3',
      'divo',
      'huayra',
      'revuelto',
      'laferrari',
      'p1',
      'wraith',
    ]);
  });

  describe('troca automática', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const wait = (ms: number) =>
      act(async () => {
        jest.advanceTimersByTime(ms);
      });

    test('depois do intervalo o veículo troca sozinho, e continua trocando', async () => {
      await renderWithProviders(<CardexScreen />);
      expect(await screen.findByText('KOENIGSEGG JESKO')).toBeTruthy();
      await wait(AUTO_ADVANCE_MS - 50);
      expect(screen.getByText('KOENIGSEGG JESKO')).toBeTruthy();
      await wait(50);
      expect(screen.getByText('FORD BRONCO')).toBeTruthy();
      await wait(AUTO_ADVANCE_MS);
      expect(screen.getByText(shownName(2))).toBeTruthy();
    });

    test('o toque continua trocando e recomeça a contagem', async () => {
      await renderWithProviders(<CardexScreen />);
      await screen.findByText('KOENIGSEGG JESKO');
      await wait(AUTO_ADVANCE_MS - 100);
      await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
      expect(screen.getByText('FORD BRONCO')).toBeTruthy();
      // O intervalo antigo venceria agora; o Bronco fica.
      await wait(200);
      expect(screen.getByText('FORD BRONCO')).toBeTruthy();
      await wait(AUTO_ADVANCE_MS);
      expect(screen.getByText(shownName(2))).toBeTruthy();
    });

    test('com a cena fora da vista (página rolada), nada troca; de volta ao topo, volta a trocar', async () => {
      await renderWithProviders(<CardexScreen />);
      await screen.findByText('KOENIGSEGG JESKO');
      const scroll = (y: number) =>
        fireEvent.scroll(screen.getByTestId('screen-scroll'), { nativeEvent: { contentOffset: { x: 0, y } } });
      await scroll(900);
      await wait(AUTO_ADVANCE_MS * 2);
      expect(screen.getByText('KOENIGSEGG JESKO')).toBeTruthy();
      await scroll(0);
      await wait(AUTO_ADVANCE_MS);
      expect(screen.getByText('FORD BRONCO')).toBeTruthy();
    });

    test('com a cena só em parte à vista, ela continua viva: o toque troca o veículo e a troca automática segue', async () => {
      await renderWithProviders(<CardexScreen />);
      await screen.findByText('KOENIGSEGG JESKO');
      // Nos testes a janela tem 750 de largura: a cena mede ~635 de altura. Em 400, mais da metade já rolou.
      await fireEvent.scroll(screen.getByTestId('screen-scroll'), { nativeEvent: { contentOffset: { x: 0, y: 400 } } });
      await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
      expect(screen.getByText('FORD BRONCO')).toBeTruthy();
      await wait(AUTO_ADVANCE_MS);
      expect(screen.getByText(shownName(2))).toBeTruthy();
    });

    test('com o painel de captura aberto, nada troca por trás dele', async () => {
      await renderWithProviders(<CardexScreen />);
      await screen.findByText('KOENIGSEGG JESKO');
      await fireEvent.press(screen.getByText('CAPTURAR'));
      await wait(AUTO_ADVANCE_MS * 2);
      expect(screen.getByText('KOENIGSEGG JESKO')).toBeTruthy();
    });
  });

  test('a frase saiu; CAPTURAR abre o painel com Importar da biblioteca e Câmera', async () => {
    await renderWithProviders(<CardexScreen />);
    await screen.findByText('KOENIGSEGG JESKO');
    expect(screen.queryByText(/vira um card/)).toBeNull();
    expect(screen.queryByText('Importar da biblioteca')).toBeNull();
    await fireEvent.press(screen.getByText('CAPTURAR'));
    expect(screen.getByText('Importar da biblioteca')).toBeTruthy();
    expect(screen.getByText('Câmera')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('Câmera no painel pede a permissão, abre a câmera e fecha o painel', async () => {
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByText('CAPTURAR'));
    await fireEvent.press(screen.getByText('Câmera'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/camera'));
    expect(mockRequestCamera).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('Importar da biblioteca')).toBeNull());
  });

  test('a cena não tira o progresso nem a lista do lugar', async () => {
    await renderWithProviders(<CardexScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 8')).toBeTruthy();
    expect(screen.getByText('CARDEX · VERSÕES CAPTURADAS')).toBeTruthy();
    expect(screen.getByText('Porsche')).toBeTruthy();
  });
});

describe('tinta do mostruário', () => {
  test('a tinta fica só na caixa da cena, atrás do carro, e começa depois do primeiro quadro dele', async () => {
    await renderWithProviders(<CardexScreen />);
    await screen.findByText('KOENIGSEGG JESKO');
    const first = mockInk[0];
    expect(first?.plate).toBe(INK_PLATES.mostruario);
    // Nos testes a janela tem 750 de largura.
    expect(first?.width).toBe(750);
    expect(first?.height).toBeCloseTo(sceneLayout(750).height, 6);
    // Na primeira passada a água ainda não começa: a cena monta sem disputar o JavaScript com ela.
    expect(first?.start).toBe(false);
    await waitFor(() => expect(lastInk()?.start).toBe(true));
    expect(screen.getAllByTestId('mostruario-ink')).toHaveLength(1);
  });

  test('tocar na cena solta uma gota onde o dedo tocou, em pontos da caixa da tinta', async () => {
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByLabelText(/Trocar de veículo/), {
      nativeEvent: { locationX: 120, locationY: 80, pageX: 300, pageY: 520 },
    });
    expect(mockDrop).toHaveBeenCalledTimes(1);
    const [x, y, scale] = mockDrop.mock.calls[0] as [number, number, number];
    expect([x, y]).toEqual([120, 80]);
    expect(scale).toBeGreaterThanOrEqual(0.7);
    expect(scale).toBeLessThanOrEqual(1.3);
  });

  test('a troca automática não solta gota; rolar a página mexe na água e, com a cena fora da vista, a tinta para', async () => {
    await renderWithProviders(<CardexScreen />);
    await screen.findByText('KOENIGSEGG JESKO');
    expect(lastInk()?.visible).toBe(true);
    const list = screen.getByTestId('screen-scroll');
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y: 300 } }, timeStamp: 1000 });
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y: 900 } }, timeStamp: 1100 });
    expect(mockScrollInk).toHaveBeenCalled();
    expect(lastInk()?.visible).toBe(false);
    expect(mockDrop).not.toHaveBeenCalled();
  });
});

describe('legenda da cena', () => {
  test('mostra o nome e a classe do veículo, sem o contador de posição (o Gabriel pediu para tirar)', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('KOENIGSEGG JESKO')).toBeTruthy();
    expect(screen.queryByText(`1 / ${CYCLE.length}`)).toBeNull();
  });
});

describe('badges na tela Cardex', () => {
  test('um espaço reservado por coleção com carros, sem nenhum badge conquistado', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('BADGES')).toBeTruthy();
    // O catálogo de teste tem 4 coleções; uma delas não tem carros e fica sem espaço.
    expect(screen.getAllByTestId(/^badge-slot-/)).toHaveLength(3);
    expect(screen.getByLabelText('Espaço reservado para o badge da coleção Esportivos dos anos 90')).toBeTruthy();
    expect(screen.queryByTestId('badge-slot-vazia')).toBeNull();
    expect(screen.queryByText(/conquistad/i)).toBeNull();
  });
});
