import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { makeMutable } from 'react-native-reanimated';

import { TabPage } from './TabPage';
import { TabDragContext, type TabDrag } from './tabDrag';

jest.mock('expo-router', () => ({ useRoute: () => ({ name: 'catalog' }) }));

describe('TabPage', () => {
  test('fora das abas, mostra o conteúdo como ele é', async () => {
    await render(
      <TabPage>
        <Text>conteúdo</Text>
      </TabPage>,
    );
    expect(screen.getByText('conteúdo')).toBeTruthy();
  });

  test('dentro das abas, a página da aba arrastada vai junto com o dedo', async () => {
    const drag: TabDrag = { offset: makeMutable(-60), route: makeMutable('catalog'), position: makeMutable(1.2) };
    await render(
      <TabDragContext.Provider value={drag}>
        <TabPage>
          <Text>conteúdo</Text>
        </TabPage>
      </TabDragContext.Provider>,
    );
    expect(screen.getByText('conteúdo')).toBeTruthy();
    const page = screen.toJSON();
    if (page === null || Array.isArray(page)) throw new Error('esperava uma View só');
    const style = [page.props.style].flat(3).reduce((all: Record<string, unknown>, part) => ({ ...all, ...(part as object) }), {});
    expect(style).toMatchObject({ flex: 1 });
    expect(JSON.stringify(style.transform)).toContain('-60');
  });
});
