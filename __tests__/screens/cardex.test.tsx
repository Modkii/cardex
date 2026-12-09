import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import CardexScreen from '../../src/app/(tabs)/index';
import { makeSighting, renderWithProviders } from '../../src/test/providers';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  // A cena de pontos para de animar quando a tela perde o foco.
  useIsFocused: () => true,
}));

beforeEach(() => jest.clearAllMocks());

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
  test('ao abrir, mostra o Jesko, a classe dele e a posição no ciclo', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('KOENIGSEGG JESKO')).toBeTruthy();
    expect(screen.getByText('HIPERCARRO')).toBeTruthy();
    expect(screen.getByText('1 / 2 · TOQUE')).toBeTruthy();
    expect(screen.getByLabelText('Koenigsegg Jesko, Hipercarro. Trocar de veículo.')).toBeTruthy();
  });

  test('o toque na cena leva ao próximo veículo, e do último volta ao primeiro', async () => {
    await renderWithProviders(<CardexScreen />);
    await fireEvent.press(await screen.findByLabelText(/Trocar de veículo/));
    expect(screen.getByText('FORD BRONCO')).toBeTruthy();
    expect(screen.getByText('OFF-ROAD')).toBeTruthy();
    expect(screen.getByText('2 / 2 · TOQUE')).toBeTruthy();
    expect(screen.queryByText('KOENIGSEGG JESKO')).toBeNull();
    await fireEvent.press(screen.getByLabelText(/Trocar de veículo/));
    expect(screen.getByText('KOENIGSEGG JESKO')).toBeTruthy();
    expect(screen.getByText('1 / 2 · TOQUE')).toBeTruthy();
  });

  test('a frase e o botão Capturar, que abre a aba de captura', async () => {
    await renderWithProviders(<CardexScreen />);
    expect(await screen.findByText('Cada carro que você vê na rua vira um card.')).toBeTruthy();
    await fireEvent.press(screen.getByText('CAPTURAR'));
    expect(mockPush).toHaveBeenCalledWith('/capture');
  });

  test('a cena não tira o progresso nem a lista do lugar', async () => {
    await renderWithProviders(<CardexScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('1 / 8')).toBeTruthy();
    expect(screen.getByText('CARDEX · VERSÕES CAPTURADAS')).toBeTruthy();
    expect(screen.getByText('Porsche')).toBeTruthy();
  });
});
