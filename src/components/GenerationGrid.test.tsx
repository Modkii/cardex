import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { testCatalog } from '../catalog/fixture';
import { GenerationGrid, type GenerationGroup } from './GenerationGrid';

// A tinta vira um texto que diz se está animando, para o teste enxergar a prop.
jest.mock('../ink/Suminagashi', () => {
  const { Text } = require('react-native') as typeof import('react-native');
  return {
    Suminagashi: ({ animated }: { animated: boolean }) => <Text>{animated ? 'tinta animada' : 'tinta parada'}</Text>,
  };
});

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

const porsche = testCatalog.models.filter((m) => m.brandId === 'porsche');
const groups: GenerationGroup[] = porsche.map((model) => ({ model, generations: model.generations }));
const captured = new Set(porsche.flatMap((m) => m.generations.map((g) => g.id)));

/** O Jest não mede nada: informa o tamanho da lista e de cada linha para a FlatList calcular o que está visível. */
async function layoutAll() {
  const list = screen.getByTestId('generation-grid');
  await fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  const rows = screen.getAllByTestId(/^grid-row-/);
  let y = 0;
  for (const row of rows) {
    await fireEvent(row, 'layout', { nativeEvent: { layout: { x: 0, y, width: 390, height: 100 } } });
    y += 100;
  }
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  mockFocused = true;
});
afterEach(() => jest.useRealTimers());

describe('GenerationGrid', () => {
  test('na tela em foco, os quadros visíveis animam a tinta', async () => {
    await render(<GenerationGrid groups={groups} captured={captured} latestPhoto={new Map()} onPressGeneration={() => undefined} />);
    await layoutAll();
    expect(screen.getAllByText('tinta animada').length).toBeGreaterThan(0);
  });

  test('com outra tela por cima (sem foco), nenhuma tinta anima', async () => {
    mockFocused = false;
    await render(<GenerationGrid groups={groups} captured={captured} latestPhoto={new Map()} onPressGeneration={() => undefined} />);
    await layoutAll();
    expect(screen.queryAllByText('tinta animada')).toHaveLength(0);
    expect(screen.getAllByText('tinta parada').length).toBeGreaterThan(0);
  });
});
