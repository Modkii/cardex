import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import ProfileScreen from '../../src/app/(tabs)/profile';
import { AuthError } from '../../src/data/AuthService';
import { makeSighting, renderWithProviders } from '../../src/test/providers';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }) }));

describe('ProfileScreen', () => {
  test('mostra e-mail, total, a mais rara e a lista fora do catálogo', async () => {
    const sightings = [
      makeSighting({ generationId: 'porsche-911-996' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: null, customName: 'Fusca azul' }),
    ];
    await renderWithProviders(<ProfileScreen />, { sightings });
    expect(await screen.findByText('gabriel@example.com')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Porsche · 911 · 993')).toBeTruthy();
    expect(screen.getByText('Fusca azul')).toBeTruthy();
  });

  test('captura de geração que saiu do catálogo aparece na lista fora do catálogo', async () => {
    const sightings = [
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'geracao-removida' }),
    ];
    await renderWithProviders(<ProfileScreen />, { sightings });
    expect(await screen.findByText('2')).toBeTruthy();
    expect(screen.getByText('Removido do catálogo')).toBeTruthy();
    expect(screen.queryByText('Nenhuma captura fora do catálogo.')).toBeNull();
  });

  test('a foto fora do catálogo usa a URL sem o token como chave do cache', async () => {
    await renderWithProviders(<ProfileScreen />, {
      sightings: [makeSighting({ generationId: null, customName: 'Fusca azul', photoUri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc' })],
    });
    const photo = await screen.findByLabelText('Foto de Fusca azul');
    expect(photo.props.source).toEqual({ uri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc', cacheKey: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg' });
  });

  test('sem capturas mostra 0 e "—" na mais rara', async () => {
    await renderWithProviders(<ProfileScreen />);
    expect(await screen.findByText('0')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByText('Nenhuma captura fora do catálogo.')).toBeTruthy();
  });

  test('se as capturas não carregaram, o total mostra "—" em vez de 0', async () => {
    const list = jest.fn(async () => { throw new Error('sem rede'); });
    await renderWithProviders(<ProfileScreen />, { repository: { list } });
    await screen.findByText('gabriel@example.com');
    await waitFor(() => expect(screen.getAllByText('—')).toHaveLength(2));
    expect(screen.queryByText('0')).toBeNull();
  });

  test('mostra onde as capturas ficam guardadas', async () => {
    const local = await renderWithProviders(<ProfileScreen />);
    expect(await screen.findByText('Capturas salvas só neste aparelho')).toBeTruthy();
    await local.unmount();
    await renderWithProviders(<ProfileScreen />, { storage: 'cloud' });
    expect(await screen.findByText('Capturas salvas na nuvem')).toBeTruthy();
  });

  test('Sair chama signOut', async () => {
    const signOut = jest.fn(async () => undefined);
    await renderWithProviders(<ProfileScreen />, { auth: { signOut } });
    await screen.findByText('gabriel@example.com');
    await fireEvent.press(screen.getByText('SAIR'));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
  });

  test('Sair sem internet mostra o aviso e continua no perfil', async () => {
    const signOut = jest.fn(async () => { throw new AuthError('network'); });
    await renderWithProviders(<ProfileScreen />, { auth: { signOut } });
    await screen.findByText('gabriel@example.com');
    await fireEvent.press(screen.getByText('SAIR'));
    expect(await screen.findByText('Sem conexão. Verifique a internet e tente de novo.')).toBeTruthy();
    expect(screen.getByText('gabriel@example.com')).toBeTruthy();
  });
});
