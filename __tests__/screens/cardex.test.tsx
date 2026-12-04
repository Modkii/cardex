import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import CardexScreen from '../../src/app/(tabs)/index';
import { makeSighting, renderWithProviders } from '../../src/test/providers';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }) }));

beforeEach(() => jest.clearAllMocks());

describe('CardexScreen', () => {
  test('com 1 captura de Porsche, a aba Marcas mostra "1 / 4"', async () => {
    await renderWithProviders(<CardexScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 4')).toBeTruthy();
    expect(screen.getByText('Porsche')).toBeTruthy();
    expect(screen.getAllByText('0 / 2')).toHaveLength(2); // Lamborghini e Ferrari, 2 gerações cada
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
