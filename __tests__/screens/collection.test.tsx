import { screen } from '@testing-library/react-native';
import CollectionScreen from '../../src/app/collection/[id]';
import { makeSighting, renderWithProviders } from '../../src/test/providers';

let mockParams: Record<string, string> = { id: 'anos-90' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
}));

describe('CollectionScreen', () => {
  test('com 1 captura dos anos 90 mostra "1 / 2 versões"', async () => {
    mockParams = { id: 'anos-90' };
    await renderWithProviders(<CollectionScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 2 VERSÕES')).toBeTruthy();
    expect(screen.getByText('Esportivos dos anos 90')).toBeTruthy();
  });
});
