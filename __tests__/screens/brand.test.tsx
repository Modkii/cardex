import { screen } from '@testing-library/react-native';
import BrandScreen from '../../src/app/brand/[id]';
import { makeSighting, renderWithProviders } from '../../src/test/providers';

let mockParams: Record<string, string> = { id: 'porsche' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
}));

describe('BrandScreen', () => {
  test('com 1 captura de Porsche mostra "1 / 4 versões"', async () => {
    mockParams = { id: 'porsche' };
    await renderWithProviders(<BrandScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 4 VERSÕES')).toBeTruthy();
    expect(screen.getByText('Porsche')).toBeTruthy();
  });

  test('marca que não existe avisa em vez de quebrar', async () => {
    mockParams = { id: 'nao-existe' };
    await renderWithProviders(<BrandScreen />);
    expect(await screen.findByText('Marca não encontrada.')).toBeTruthy();
  });
});
