import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import CardexScreen from '../../src/app/(tabs)/index';
import { OpeningProvider } from '../../src/opening/OpeningProvider';
import { DotScene } from '../../src/scene/DotScene';
import { SCENE_DATA } from '../../src/scene/data';
import { GROUND, type GroundUniforms } from '../../src/scene/groundShader';
import { sceneLayout, sceneWindow } from '../../src/scene/sceneConfig';
import { AUTO_ADVANCE_MS } from '../../src/scene/useAutoAdvance';
import { loadVehicles } from '../../src/scene/vehicles';
import { emptyShowroom, placeCard } from '../../src/showroom/showroom';
import { SHOWROOM_LOAD_FAILED, SHOWROOM_SAVE_FAILED } from '../../src/state/useShowroom';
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

// O Skia é um mock (jest.setup.ts) em que Group, Fill e Shader não desenham nada. Neste arquivo os dois
// primeiros deixam os filhos passarem e o Shader guarda o que recebe: assim os testes leem os uniforms
// que a cena manda de verdade para o shader do chão e do céu.
type SentUniforms = { value: Partial<GroundUniforms> };
const mockShaders: { uniforms?: SentUniforms }[] = [];
{
  const skia = jest.requireMock('@shopify/react-native-skia') as Record<string, unknown>;
  const passChildren = ({ children }: { children?: unknown }) => children ?? null;
  skia.Group = passChildren;
  skia.Fill = passChildren;
  skia.Shader = (props: { uniforms?: SentUniforms }) => {
    mockShaders.push(props);
    return null;
  };
}

/** Os uniforms que a cena mandou por último para o chão e o céu. */
function groundSent(): GroundUniforms {
  const sent = mockShaders.filter((props) => props.uniforms?.value.uPulse !== undefined).pop();
  if (sent?.uniforms === undefined) throw new Error('A cena não desenhou o chão.');
  return sent.uniforms.value as GroundUniforms;
}
/** Quantas gotas as trocas de carro adiantaram no chão, além das que o tempo traz. */
const dropsAhead = (sent: GroundUniforms) => sent.uClock - sent.uTime / GROUND.period;

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...(jest.requireActual('react-native-reanimated') as typeof import('react-native-reanimated')),
  useReducedMotion: () => mockReducedMotion,
}));

// A ordem dos carros é sorteada (pedido de 2026-12-09). Nos testes, ela é a do ciclo, a não ser que o teste
// escolha outra em `mockOrder`; assim os testes antigos continuam abrindo no Jesko.
let mockOrder: ((count: number, avoidFirst?: number) => number[]) | null = null;
const mockShuffleCalls: { count: number; avoidFirst?: number }[] = [];
jest.mock('../../src/scene/vehicles', () => {
  const actual = jest.requireActual('../../src/scene/vehicles') as typeof import('../../src/scene/vehicles');
  return {
    ...actual,
    shuffledOrder: (count: number, _random?: () => number, avoidFirst?: number) => {
      mockShuffleCalls.push({ count, avoidFirst });
      return mockOrder ? mockOrder(count, avoidFirst) : Array.from({ length: count }, (_, i) => i);
    },
  };
});

/** O ciclo do mostruário como a cena carrega (os veículos com pontos gerados) e o nome como o rótulo mostra. */
const CYCLE = loadVehicles(SCENE_DATA);
const shownName = (index: number) => CYCLE[index].name.toUpperCase();

beforeEach(() => {
  jest.clearAllMocks();
  mockShaders.length = 0;
  mockReducedMotion = false;
  mockOrder = null;
  mockShuffleCalls.length = 0;
});

describe('CardexScreen', () => {
  test('mostra o progresso geral, sem a lista de marcas e coleções (ela fica na aba Coleção)', async () => {
    await renderWithProviders(<CardexScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 8')).toBeTruthy();
    expect(screen.queryByText('Marcas')).toBeNull();
    expect(screen.queryByText('Coleções')).toBeNull();
    expect(screen.queryByText('Porsche')).toBeNull();
    expect(screen.queryByText('1 / 4')).toBeNull();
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
    expect(await screen.findByText('1 / 8')).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Não foi possível carregar suas capturas. Verifique a conexão.')).toBeNull();
  });

});

describe('cena de pontos na tela Cardex', () => {
  test('ao abrir, mostra o Jesko e a classe dele', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('KOENIGSEGG JESKO')).toBeTruthy();
    expect(screen.getByText('HIPERCARRO')).toBeTruthy();
    // A palavra "toque" saiu do rótulo da cena; o toque continua valendo (teste abaixo).
    const scene = screen.getByLabelText('Koenigsegg Jesko, Hipercarro. Trocar de veículo.');
    expect(within(scene).queryByText(/toque/i)).toBeNull();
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

  test('os doze e os vinte e dois carros de 2026-12-09 estão no ciclo, depois do Jesko e do Bronco', () => {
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
      'one-1',
      'veyron',
      'r8',
      'rs6-avant',
      'rx-7',
      'amg-gt',
      'm8',
      'm4',
      'viper',
      'challenger',
      'camaro',
      'continental-gt',
      'civic-type-r',
      'lfa',
      'valkyrie',
      'db5',
      'ferrari-812',
      'amg-one',
      'senna',
      'murcielago',
      'elise',
      'purosangue',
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

  test('a cena não tira o progresso do lugar', async () => {
    await renderWithProviders(<CardexScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 8')).toBeTruthy();
    expect(screen.getByText('CARDEX · VERSÕES CAPTURADAS')).toBeTruthy();
  });
});

// No Jest o relógio de quadros do Reanimated não roda: estes testes olham o que a troca dispara pelo
// JavaScript (a onda do céu recomeça e a gota do chão é adiantada). O desenho em si, com o relógio e o
// pulso andando, é conferido nos pixels em `src/scene/groundShader.test.ts`.
describe('o chão e o céu do mostruário', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const wait = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });
  /** A gota que a troca adianta no chão leva 1,8 s para abrir. */
  const SETTLED_MS = 2500;

  test('sem tinta suminagashi: a cena desenha as ondas do chão e os pontos do céu, atrás do carro', async () => {
    await renderWithProviders(<CardexScreen />);
    const scene = await screen.findByLabelText(/Trocar de veículo/);
    // O chão vem antes do carro: a silhueta do carro esconde as ondas e os pontos que passam atrás dele.
    const layers = within(scene).getAllByTestId(/^scene-(ground|car)$/);
    expect(layers.map((layer) => layer.props.testID)).toEqual(['scene-ground', 'scene-car']);
    // Em repouso: nenhuma troca em curso e nenhuma gota adiantada.
    expect(groundSent().uPulse).toBe(1);
    expect(dropsAhead(groundSent())).toBeCloseTo(0, 6);
  });

  test('o toque troca o carro, solta a onda pelo céu e adianta uma gota no chão', async () => {
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByLabelText(/Trocar de veículo/));
    expect(screen.getByText('FORD BRONCO')).toBeTruthy();
    // A onda recomeça no carro.
    await wait(20);
    expect(groundSent().uPulse).toBeLessThan(0.1);
    // A gota abre aos poucos, e não de uma vez.
    await wait(300);
    expect(dropsAhead(groundSent())).toBeGreaterThan(0.05);
    expect(dropsAhead(groundSent())).toBeLessThan(0.95);
    await wait(SETTLED_MS);
    expect(dropsAhead(groundSent())).toBeCloseTo(1, 3);
  });

  test('a troca automática também mexe no chão e no céu, e cada troca adianta mais uma gota', async () => {
    await renderWithProviders(<CardexScreen />);
    await screen.findByText('KOENIGSEGG JESKO');
    await wait(AUTO_ADVANCE_MS);
    expect(screen.getByText('FORD BRONCO')).toBeTruthy();
    await wait(20);
    expect(groundSent().uPulse).toBeLessThan(0.1);
    await wait(SETTLED_MS);
    expect(dropsAhead(groundSent())).toBeCloseTo(1, 3);
    await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
    await wait(SETTLED_MS);
    expect(dropsAhead(groundSent())).toBeCloseTo(2, 3);
  });

  test('com "reduzir movimento" ligado no aparelho, a troca não mexe nas ondas do chão', async () => {
    mockReducedMotion = true;
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByLabelText(/Trocar de veículo/));
    expect(screen.getByText('FORD BRONCO')).toBeTruthy();
    await wait(SETTLED_MS);
    expect(dropsAhead(groundSent())).toBe(0);
  });
});

describe('tela Cardex sem rolar', () => {
  test('a cena sobe: a janela dela corta o céu vazio de cima, com a cena inteira por dentro', async () => {
    await renderWithProviders(<CardexScreen />);
    await screen.findByText('KOENIGSEGG JESKO');
    const window = screen.getByTestId('scene-window');
    const { height, overflow } = Object.assign({}, ...[window.props.style].flat());
    expect(height).toBeCloseTo(sceneWindow(750).height, 6);
    expect(overflow).toBe('hidden');
    const inner = Object.assign({}, ...[screen.getByTestId('scene-inner').props.style].flat());
    expect(inner.marginTop).toBeCloseTo(-sceneWindow(750).cropTop, 6);
    const scene = Object.assign({}, ...[screen.getByLabelText(/Trocar de veículo/).props.style].flat());
    expect(scene.height).toBeCloseTo(sceneLayout(750).height, 6);
  });

  test('a página só rola quando não cabe na tela: sem o elástico com tudo à vista', async () => {
    await renderWithProviders(<CardexScreen />);
    expect((await screen.findByTestId('screen-scroll')).props.alwaysBounceVertical).toBe(false);
  });
});

describe('ordem aleatória dos carros da cena', () => {
  test('abre no primeiro da ordem sorteada e segue ela; no fim, sorteia outra sem repetir o último carro', async () => {
    const last = CYCLE.length - 1;
    mockOrder = (count, avoidFirst) => (avoidFirst === undefined ? Array.from({ length: count }, (_, i) => count - 1 - i) : [1, 0, ...Array.from({ length: count - 2 }, (_, i) => i + 2)]);
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText(shownName(last))).toBeTruthy();
    expect(mockShuffleCalls[0]).toEqual({ count: CYCLE.length, avoidFirst: undefined });
    await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
    expect(screen.getByText(shownName(last - 1))).toBeTruthy();
    for (let i = 2; i < CYCLE.length; i++) await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
    expect(screen.getByText(shownName(0))).toBeTruthy();
    // A rodada acabou no carro 0: a nova é pedida sem ele na frente e começa no carro 1.
    await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
    expect(mockShuffleCalls[mockShuffleCalls.length - 1]).toEqual({ count: CYCLE.length, avoidFirst: 0 });
    expect(screen.getByText(shownName(1))).toBeTruthy();
  });
});

describe('legenda da cena', () => {
  test('mostra o nome e a classe do veículo, sem o contador de posição (o Gabriel pediu para tirar)', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('KOENIGSEGG JESKO')).toBeTruthy();
    expect(screen.queryByText(`1 / ${CYCLE.length}`)).toBeNull();
  });
});

describe('showroom na tela Cardex', () => {
  const porscheAt = (index: number) => placeCard(emptyShowroom(), index, 'porsche-911-993');

  test('no lugar dos badges: 15 espaços vazios, sem texto de explicação embaixo (o Gabriel pediu para tirar)', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('SHOWROOM')).toBeTruthy();
    expect(screen.queryByText('BADGES')).toBeNull();
    await waitFor(() => expect(screen.getAllByLabelText(/^Espaço \d+ da showroom, vazio$/)).toHaveLength(15));
    expect(screen.queryByText(/Segure um card/)).toBeNull();
  });

  test('tocar num espaço vazio abre os seus cards; escolher um põe ele no espaço e guarda', async () => {
    const set = jest.fn(async () => undefined);
    await renderWithProviders(<CardexScreen />, {
      sightings: [makeSighting({ generationId: 'ferrari-f40-f40' }), makeSighting({ generationId: 'porsche-911-993' })],
      showroom: { set },
    });
    await fireEvent.press(await screen.findByLabelText('Espaço 1 da showroom, vazio'));
    expect(screen.getByText('ESCOLHER CARD')).toBeTruthy();
    expect(screen.getByLabelText('Escolher Porsche 911 993')).toBeTruthy();
    expect(screen.queryByLabelText('Escolher Lamborghini Diablo VT')).toBeNull(); // não capturado
    await fireEvent.press(screen.getByLabelText('Escolher Ferrari F40'));
    expect(set).toHaveBeenCalledWith('u1', placeCard(emptyShowroom(), 0, 'ferrari-f40-f40'));
    expect(screen.getByLabelText('Ferrari F40, na showroom')).toBeTruthy();
    expect(screen.queryByText('ESCOLHER CARD')).toBeNull();
  });

  test('tocar num card da showroom abre o card', async () => {
    await renderWithProviders(<CardexScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993' })],
      showroom: { get: async () => porscheAt(4) },
    });
    await fireEvent.press(await screen.findByLabelText('Porsche 911 993, na showroom'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/card/[generationId]', params: { generationId: 'porsche-911-993' } });
  });

  test('segurar um card mostra trocar e retirar; retirar deixa o espaço vazio e guarda', async () => {
    const set = jest.fn(async () => undefined);
    await renderWithProviders(<CardexScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993' })],
      showroom: { get: async () => porscheAt(4), set },
    });
    await fireEvent(await screen.findByLabelText('Porsche 911 993, na showroom'), 'longPress');
    expect(screen.getByText('Trocar por outro')).toBeTruthy();
    await fireEvent.press(screen.getByText('Retirar da showroom'));
    expect(set).toHaveBeenCalledWith('u1', emptyShowroom());
    expect(screen.getByLabelText('Espaço 5 da showroom, vazio')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('trocar por outro mostra os outros cards e põe o escolhido no mesmo espaço', async () => {
    const set = jest.fn(async () => undefined);
    await renderWithProviders(<CardexScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993' }), makeSighting({ generationId: 'ferrari-f40-f40' })],
      showroom: { get: async () => porscheAt(4), set },
    });
    await fireEvent(await screen.findByLabelText('Porsche 911 993, na showroom'), 'longPress');
    await fireEvent.press(screen.getByText('Trocar por outro'));
    expect(screen.getByText('TROCAR PORSCHE 911 993')).toBeTruthy();
    expect(screen.queryByLabelText('Escolher Porsche 911 993')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Escolher Ferrari F40'));
    expect(set).toHaveBeenCalledWith('u1', placeCard(emptyShowroom(), 4, 'ferrari-f40-f40'));
    expect(screen.getByLabelText('Ferrari F40, na showroom')).toBeTruthy();
  });

  test('sem cards capturados, a lista explica que é preciso capturar antes', async () => {
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByLabelText('Espaço 1 da showroom, vazio'));
    expect(screen.getByText('Você ainda não tem cards. Capture um carro para colocá-lo na showroom.')).toBeTruthy();
  });

  test('um card guardado que não está mais na sua Cardex deixa o espaço vazio', async () => {
    await renderWithProviders(<CardexScreen />, { showroom: { get: async () => porscheAt(0) } });
    await waitFor(() => expect(screen.getAllByLabelText(/^Espaço \d+ da showroom, vazio$/)).toHaveLength(15));
    expect(screen.queryByLabelText(/na showroom$/)).toBeNull();
  });

  test('se não der para guardar, o espaço volta a ficar vazio e aparece o aviso', async () => {
    await renderWithProviders(<CardexScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993' })],
      showroom: {
        set: async () => {
          throw new Error('Supabase: guardar a showroom: offline');
        },
      },
    });
    await fireEvent.press(await screen.findByLabelText('Espaço 1 da showroom, vazio'));
    await fireEvent.press(screen.getByLabelText('Escolher Porsche 911 993'));
    expect(await screen.findByText(SHOWROOM_SAVE_FAILED)).toBeTruthy();
    expect(screen.getByLabelText('Espaço 1 da showroom, vazio')).toBeTruthy();
  });

  test('se a showroom não carregar, os espaços não mudam e dá para carregar de novo', async () => {
    let fail = true;
    await renderWithProviders(<CardexScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993' })],
      showroom: {
        get: async () => {
          if (fail) throw new Error('offline');
          return porscheAt(2);
        },
      },
    });
    expect(await screen.findByText(SHOWROOM_LOAD_FAILED)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Espaço 1 da showroom, vazio'));
    expect(screen.queryByText('ESCOLHER CARD')).toBeNull();
    fail = false;
    await fireEvent.press(screen.getByText('CARREGAR DE NOVO'));
    expect(await screen.findByLabelText('Porsche 911 993, na showroom')).toBeTruthy();
    expect(screen.queryByText(SHOWROOM_LOAD_FAILED)).toBeNull();
  });
});

describe('a cena com a abertura (spec, 13.4)', () => {
  test('abre no carro pedido, e não no primeiro da ordem', async () => {
    await renderWithProviders(<DotScene width={390} firstVehicleId="one-1" />);
    expect(await screen.findByText('KOENIGSEGG ONE:1')).toBeTruthy();
    expect(screen.queryByText('KOENIGSEGG JESKO')).toBeNull();
  });

  test('depois do carro pedido, segue a ordem sem repeti-lo logo em seguida', async () => {
    await renderWithProviders(<DotScene width={390} firstVehicleId="one-1" />);
    await fireEvent.press(await screen.findByLabelText(/Trocar de veículo/));
    expect(screen.queryByText('KOENIGSEGG ONE:1')).toBeNull();
    expect(screen.getByText('KOENIGSEGG JESKO')).toBeTruthy();
  });

  test('um carro pedido que não existe abre no primeiro da ordem, sem erro', async () => {
    await renderWithProviders(<DotScene width={390} firstVehicleId="nope" />);
    expect(await screen.findByText('KOENIGSEGG JESKO')).toBeTruthy();
  });

  describe('sem troca enquanto a abertura está por cima', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test('nem pelo intervalo nem pelo toque', async () => {
      await renderWithProviders(<DotScene width={390} firstVehicleId="one-1" autoAdvance={false} dotsHidden />);
      expect(await screen.findByText('KOENIGSEGG ONE:1')).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(AUTO_ADVANCE_MS * 2);
      });
      await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
      expect(screen.getByText('KOENIGSEGG ONE:1')).toBeTruthy();
    });
  });
});

describe('a tela Cardex com a abertura do app', () => {
  test('abre no One:1, que é o carro da logo, e não troca enquanto a abertura está por cima', async () => {
    await renderWithProviders(
      <OpeningProvider>
        <CardexScreen />
      </OpeningProvider>,
    );
    const hidden = { includeHiddenElements: true };
    expect(await screen.findByText('KOENIGSEGG ONE:1', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/Trocar de veículo/, hidden));
    expect(screen.getByText('KOENIGSEGG ONE:1', hidden)).toBeTruthy();
  });
});
