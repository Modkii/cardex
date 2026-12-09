import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { TabSwipe } from './TabSwipe';
import { SWIPE } from './swipeRule';

interface PanConfig {
  activeOffsetX: [number, number];
  failOffsetY: [number, number];
  runOnJS: boolean;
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

async function swipe(pathname: string, translationX: number, velocityX = 0, canceled = false) {
  mockPathname = pathname;
  await render(
    <TabSwipe>
      <Text>conteúdo</Text>
    </TabSwipe>,
  );
  mockConfig?.onDeactivate({ canceled, translationX, velocityX });
}

describe('TabSwipe', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockConfig = undefined;
  });

  test('mostra as abas e só pega o arrasto para os lados', async () => {
    await swipe('/', 0);
    expect(screen.getByText('conteúdo')).toBeTruthy();
    expect(mockConfig?.activeOffsetX).toEqual([-SWIPE.activate, SWIPE.activate]);
    expect(mockConfig?.failOffsetY).toEqual([-SWIPE.fail, SWIPE.fail]);
    expect(mockConfig?.runOnJS).toBe(true);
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
});
