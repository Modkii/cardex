import { fireEvent, render, screen } from '@testing-library/react-native';

import { Screen } from './Screen';
import { AppText } from './AppText';
import { TAB_BAR_HEIGHT, TabBar, tabBarSpace, type TabBarProps } from './TabBar';

function makeProps(index: number) {
  const emit = jest.fn(() => ({ defaultPrevented: false }));
  const navigateToTab = jest.fn();
  const routes = [
    { key: 'index-1', name: 'index' },
    { key: 'catalog-2', name: 'catalog' },
    { key: 'profile-3', name: 'profile' },
  ];
  const descriptors = {
    'index-1': { options: { title: 'Cardex' } },
    'catalog-2': { options: { title: 'Coleção' } },
    'profile-3': { options: { title: 'Perfil' } },
  };
  const props = { state: { index, routes }, descriptors, emitter: { emit }, navigateToTab, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
  return { props: props as unknown as TabBarProps, emit, navigateToTab };
}

describe('TabBar', () => {
  test('mostra as três abas e marca a que está aberta', async () => {
    const { props } = makeProps(1);
    await render(<TabBar {...props} />);
    expect(screen.getByRole('tab', { name: 'Cardex' }).props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByRole('tab', { name: 'Coleção' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByRole('tab', { name: 'Perfil' })).toBeTruthy();
    expect(screen.getByText('COLEÇÃO')).toBeTruthy();
  });

  test('tocar em outra aba avisa o navegador e troca de aba', async () => {
    const { props, emit, navigateToTab } = makeProps(0);
    await render(<TabBar {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Perfil' }));
    expect(emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'profile-3', canPreventDefault: true });
    expect(navigateToTab).toHaveBeenCalledWith('profile-3');
  });

  test('tocar na aba que já está aberta não navega de novo', async () => {
    const { props, emit, navigateToTab } = makeProps(0);
    await render(<TabBar {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Cardex' }));
    expect(emit).toHaveBeenCalled();
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  test('quem escuta o toque pode impedir a troca', async () => {
    const { props, emit, navigateToTab } = makeProps(0);
    emit.mockReturnValue({ defaultPrevented: true });
    await render(<TabBar {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Coleção' }));
    expect(navigateToTab).not.toHaveBeenCalled();
  });
});

describe('Screen com rolagem', () => {
  test('arrastar a página recolhe o teclado, e o teclado aberto não cobre o fim da lista', async () => {
    await render(
      <Screen title="Coleção" scroll>
        <AppText>conteúdo</AppText>
      </Screen>,
    );
    const scroll = screen.getByTestId('screen-scroll');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
    expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });
});

describe('espaço da barra de abas', () => {
  test('cobre a cápsula, a margem de baixo e uma folga', () => {
    expect(tabBarSpace(0)).toBe(TAB_BAR_HEIGHT + 12 + 16);
    // Com a barra de gestos do iPhone, a margem de baixo é a área segura.
    expect(tabBarSpace(34)).toBe(TAB_BAR_HEIGHT + 34 + 16);
  });

  test('só as telas de aba reservam esse espaço no fim da rolagem', async () => {
    const plain = await render(
      <Screen title="Marca" scroll>
        <AppText>conteúdo</AppText>
      </Screen>,
    );
    expect(JSON.stringify(plain.toJSON())).toContain('"paddingBottom":0');
    await plain.unmount();
    const tab = await render(
      <Screen title="Perfil" scroll tabs>
        <AppText>conteúdo</AppText>
      </Screen>,
    );
    expect(JSON.stringify(tab.toJSON())).toContain(`"paddingBottom":${tabBarSpace(0)}`);
  });
});
