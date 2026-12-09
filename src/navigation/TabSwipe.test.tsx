import { render, screen } from '@testing-library/react-native';
import { Text, useWindowDimensions } from 'react-native';

import { TabSwipe } from './TabSwipe';
import { useTabDrag, type TabDrag } from './tabDrag';
import { FLOW, SWIPE, dragOffset, dragPosition } from './swipeRule';

interface PanConfig {
  activeOffsetX: [number, number];
  failOffsetY: [number, number];
  runOnJS?: boolean;
  onActivate: () => void;
  onUpdate: (event: { translationX: number }) => void;
  onDeactivate: (event: { canceled: boolean; translationX: number; velocityX: number }) => void;
}

let mockPathname = '/';
const mockNavigate = jest.fn();
let mockConfig: PanConfig | undefined;

jest.mock('expo-router', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ navigate: mockNavigate }),
}));

// O gesto é nativo: no teste fica só a configuração que o componente entrega a ele.
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native') as typeof import('react-native');
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children: unknown }) => children,
    usePanGesture: (config: PanConfig) => {
      mockConfig = config;
      return {};
    },
  };
});

let drag: TabDrag | null = null;
let width = 0;

/** Lê o arrasto que as páginas e a barra recebem. */
function Probe() {
  drag = useTabDrag();
  width = useWindowDimensions().width;
  return <Text>conteúdo</Text>;
}

async function show(pathname: string) {
  mockPathname = pathname;
  await render(
    <TabSwipe>
      <Probe />
    </TabSwipe>,
  );
}

/** Solta o dedo; a troca de rota vai do gesto para o JavaScript numa microtarefa. */
function release(translationX: number, velocityX = 0, canceled = false) {
  mockConfig?.onDeactivate({ canceled, translationX, velocityX });
  jest.runAllTicks();
}

async function swipe(pathname: string, translationX: number, velocityX = 0, canceled = false) {
  await show(pathname);
  release(translationX, velocityX, canceled);
}

describe('TabSwipe', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockNavigate.mockClear();
    mockConfig = undefined;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('mostra as abas e só pega o arrasto para os lados', async () => {
    await swipe('/', 0);
    expect(screen.getByText('conteúdo')).toBeTruthy();
    expect(mockConfig?.activeOffsetX).toEqual([-SWIPE.activate, SWIPE.activate]);
    expect(mockConfig?.failOffsetY).toEqual([-SWIPE.fail, SWIPE.fail]);
    // O gesto roda na thread de interface, junto com o dedo; só a troca de rota vai para o JavaScript.
    expect(mockConfig?.runOnJS).toBeUndefined();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('deslizar para a esquerda abre a aba seguinte', async () => {
    await swipe('/', -SWIPE.distance);
    expect(mockNavigate).toHaveBeenCalledWith('/catalog');
  });

  test('deslizar para a direita volta para a aba anterior', async () => {
    await swipe('/profile', SWIPE.distance);
    expect(mockNavigate).toHaveBeenCalledWith('/catalog');
  });

  test('nas pontas, um arrasto curto ou um gesto cancelado não trocam de aba', async () => {
    await swipe('/', SWIPE.distance * 2);
    await swipe('/profile', -SWIPE.distance * 2);
    await swipe('/catalog', -(SWIPE.distance - 1));
    await swipe('/catalog', -SWIPE.distance * 2, 0, true);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('enquanto o dedo anda, a página da aba aberta e a pílula da barra o acompanham', async () => {
    await show('/catalog');
    expect(drag).not.toBeNull();
    expect(drag?.position.value).toBe(1);
    mockConfig?.onActivate();
    expect(drag?.route.value).toBe('catalog');
    mockConfig?.onUpdate({ translationX: -120 });
    expect(drag?.offset.value).toBeCloseTo(dragOffset(-120, 1, 3, width), 10);
    expect(drag?.position.value).toBeCloseTo(dragPosition(-120, 1, 3, width), 10);
    expect(drag?.offset.value).toBeCloseTo(-120 * FLOW.follow, 10);
  });

  test('na primeira aba, puxar para a direita só estica um pouco a página', async () => {
    await show('/');
    mockConfig?.onActivate();
    mockConfig?.onUpdate({ translationX: 300 });
    expect(drag?.offset.value).toBeGreaterThan(0);
    expect(drag?.offset.value).toBeLessThanOrEqual(width * FLOW.edge);
    expect(drag?.position.value).toBe(0);
  });

  test('ao trocar de aba pelo dedo, a pílula já vai para a aba nova', async () => {
    await show('/');
    mockConfig?.onActivate();
    mockConfig?.onUpdate({ translationX: -SWIPE.distance });
    release(-SWIPE.distance);
    expect(mockNavigate).toHaveBeenCalledWith('/catalog');
    jest.advanceTimersByTime(FLOW.duration + 400);
    expect(drag?.position.value).toBeCloseTo(1, 3);
    expect(drag?.offset.value).toBe(0);
  });

  test('um arrasto que não chega a trocar devolve a página e a pílula para o lugar', async () => {
    await show('/catalog');
    mockConfig?.onActivate();
    mockConfig?.onUpdate({ translationX: -30 });
    release(-30);
    jest.advanceTimersByTime(2000);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(drag?.offset.value).toBeCloseTo(0, 3);
    expect(drag?.position.value).toBeCloseTo(1, 3);
  });

  test('fora das abas, o gesto não mexe em nada', async () => {
    await show('/brand/porsche');
    mockConfig?.onActivate();
    mockConfig?.onUpdate({ translationX: -200 });
    release(-200);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(drag?.offset.value).toBe(0);
    expect(drag?.position.value).toBe(0);
  });
});
