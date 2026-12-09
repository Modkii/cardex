import { fireEvent, screen } from '@testing-library/react-native';
import CatalogScreen from '../../src/app/(tabs)/catalog';
import { BRAND_LOGOS } from '../../src/catalog/brandLogos';
import { testCatalog } from '../../src/catalog/fixture';
import { makeSighting, renderWithProviders } from '../../src/test/providers';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useIsFocused: () => true,
}));

beforeEach(() => jest.clearAllMocks());

describe('aba Coleção', () => {
  test('tem as três categorias e abre em Marcas, com o progresso de cada uma', async () => {
    await renderWithProviders(<CatalogScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('Coleção')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Marcas' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByRole('tab', { name: 'Coleções' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Busca' })).toBeTruthy();
    expect(screen.getByText('Ferrari')).toBeTruthy();
    expect(screen.getByText('Lamborghini')).toBeTruthy();
    expect(await screen.findByLabelText('Porsche, 1 de 4 versões')).toBeTruthy();
    expect(screen.getByText('1 / 4')).toBeTruthy();
  });

  test('o cartão da marca abre a tela da marca', async () => {
    await renderWithProviders(<CatalogScreen />);
    await fireEvent.press(await screen.findByText('Porsche'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/brand/[id]', params: { id: 'porsche' } });
  });

  test('cada marca com logotipo mostra o logotipo dela', async () => {
    await renderWithProviders(<CatalogScreen />);
    await screen.findByText('Porsche');
    const logos = screen.getAllByTestId('catalog-card-logo').map((logo) => logo.props.source);
    expect(logos).toContain(BRAND_LOGOS.porsche!.source);
    expect(logos).toContain(BRAND_LOGOS.ferrari!.source);
  });

  test('um logotipo por cartão de marca que tem logotipo, e nenhum a mais', async () => {
    const withLogo = testCatalog.brands.filter((brand) => BRAND_LOGOS[brand.id] !== undefined).length;
    await renderWithProviders(<CatalogScreen />);
    await screen.findByText('Porsche');
    expect(screen.getAllByTestId('catalog-card-logo')).toHaveLength(withLogo);
  });

  test('Coleções mostra as coleções e o cartão abre a tela da coleção', async () => {
    await renderWithProviders(<CatalogScreen />);
    await fireEvent.press(await screen.findByRole('tab', { name: 'Coleções' }));
    expect(screen.queryByText('Lamborghini')).toBeNull();
    // As coleções não têm logotipo.
    expect(screen.queryByTestId('catalog-card-logo')).toBeNull();
    await fireEvent.press(screen.getByText('Esportivos dos anos 90'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/collection/[id]', params: { id: 'anos-90' } });
  });
});

describe('aba Coleção · busca', () => {
  async function openSearch() {
    await renderWithProviders(<CatalogScreen />);
    await fireEvent.press(await screen.findByRole('tab', { name: 'Busca' }));
  }

  test('vazia: convida a procurar e não lista nada', async () => {
    await openSearch();
    expect(screen.getByText('Procure um carro pelo nome, pelo modelo ou pela marca.')).toBeTruthy();
    expect(screen.queryByText('Ferrari')).toBeNull();
  });

  test('com resultados: a marca e os carros; o carro abre o card e a marca abre a tela dela', async () => {
    await openSearch();
    await fireEvent.changeText(screen.getByLabelText('Buscar'), 'ferr');
    expect(screen.getByText('Ferrari')).toBeTruthy();
    expect(screen.getByText('F40')).toBeTruthy();
    expect(screen.getByText('LaFerrari')).toBeTruthy();
    expect(screen.queryByText('Procure um carro pelo nome, pelo modelo ou pela marca.')).toBeNull();
    await fireEvent.press(screen.getByText('F40'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/card/[generationId]', params: { generationId: 'ferrari-f40-f40' } });
    await fireEvent.press(screen.getByText('Ferrari'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/brand/[id]', params: { id: 'ferrari' } });
  });

  test('o resultado diz a marca e os anos do carro', async () => {
    await openSearch();
    await fireEvent.changeText(screen.getByLabelText('Buscar'), '993');
    expect(screen.getByText('911 993')).toBeTruthy();
    expect(screen.getByText('Porsche · 1994–1998')).toBeTruthy();
  });

  test('sem resultados: diz o que foi procurado', async () => {
    await openSearch();
    await fireEvent.changeText(screen.getByLabelText('Buscar'), 'zzz');
    expect(screen.getByText('Nenhum resultado para "zzz".')).toBeTruthy();
  });

  test('a busca continua lá ao trocar de categoria e voltar', async () => {
    await openSearch();
    await fireEvent.changeText(screen.getByLabelText('Buscar'), 'diablo');
    await fireEvent.press(screen.getByRole('tab', { name: 'Marcas' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Busca' }));
    expect(screen.getByText('Diablo VT')).toBeTruthy();
  });
});
