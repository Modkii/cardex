import { screen } from '@testing-library/react-native';
import CardScreen from '../../src/app/card/[generationId]';
import { makeSighting, renderWithProviders } from '../../src/test/providers';
import { themes } from '../../src/theme/theme';

let mockParams: Record<string, string> = { generationId: 'porsche-911-993' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

describe('CardScreen', () => {
  test('geração capturada 3x mostra "Visto 3x", a ficha e as capturas', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    const sightings = [
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-cayman-987' }),
    ];
    await renderWithProviders(<CardScreen />, { sightings });
    expect(await screen.findByText('Visto 3x')).toBeTruthy();
    expect(screen.getByText('993')).toBeTruthy();
    expect(screen.getByText('LENDÁRIO')).toBeTruthy();
    expect(screen.getAllByLabelText(/^Captura de /)).toHaveLength(3);
  });

  test('a foto de cada captura usa a URL sem o token como chave do cache', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993', photoUri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc' })],
    });
    const photo = await screen.findByLabelText(/^Captura de /);
    expect(photo.props.source).toEqual({ uri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc', cacheKey: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg' });
  });

  test('a foto grande do card usa a URL sem o token como chave do cache', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993', photoUri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc' })],
    });
    const hero = await screen.findByLabelText('Foto de 993');
    expect(hero.props.source).toEqual({ uri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc', cacheKey: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg' });
  });

  test('captura com a foto indisponível (photoUri vazia) mostra o card sem a foto grande', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993', photoUri: '' })],
    });
    expect(await screen.findByText('Visto 1x')).toBeTruthy();
    expect(screen.queryByLabelText('Foto de 993')).toBeNull();
    expect(screen.getByText('Foto indisponível')).toBeTruthy();
    expect(screen.queryByText('???')).toBeNull();
  });

  test('id inexistente mostra "Carro não encontrado no catálogo"', async () => {
    mockParams = { generationId: 'nao-existe' };
    await renderWithProviders(<CardScreen />);
    expect(await screen.findByText('Carro não encontrado no catálogo')).toBeTruthy();
  });

  test('geração nunca capturada mostra "???" e "Visto 0x"', async () => {
    mockParams = { generationId: 'ferrari-f40-f40' };
    await renderWithProviders(<CardScreen />);
    expect(await screen.findByText('Visto 0x')).toBeTruthy();
    expect(screen.getByText('???')).toBeTruthy();
  });

  test('geração nunca capturada não mostra cor: o selo de raridade fica cinza', async () => {
    mockParams = { generationId: 'ferrari-f40-f40' };
    await renderWithProviders(<CardScreen />);
    expect(await screen.findByText('EXÓTICO')).toHaveStyle({ color: themes.dark.colors.muted });
  });

  test('geração capturada mostra o selo na cor da raridade', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('LENDÁRIO')).toHaveStyle({ color: '#E8B23A' });
  });
});
