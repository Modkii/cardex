import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import ProfileScreen from '../../src/app/(tabs)/profile';
import { AuthError } from '../../src/data/AuthService';
import { makeSighting, renderWithProviders } from '../../src/test/providers';
import { THEME_KEY, ThemeProvider, themes } from '../../src/theme/theme';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useIsFocused: () => true,
}));

const mockLaunchLibrary = jest.fn();
const mockRequestLibrary = jest.fn(async () => ({ granted: true }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
  requestMediaLibraryPermissionsAsync: () => mockRequestLibrary(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockRequestLibrary.mockResolvedValue({ granted: true });
});

const SAVED = 'file:///doc/avatars/u1-1.jpg';
const picked = (uri: string) => ({ canceled: false, assets: [{ uri, width: 800, height: 800 }] });

describe('ProfileScreen · foto de perfil', () => {
  test('sem foto mostra o avatar padrão, com a inicial do e-mail', async () => {
    await renderWithProviders(<ProfileScreen />);
    expect(await screen.findByLabelText('Adicionar foto de perfil')).toBeTruthy();
    expect(screen.getByText('G')).toBeTruthy();
    expect(screen.queryByLabelText('Foto de perfil')).toBeNull();
  });

  test('a foto guardada aparece ao abrir o perfil', async () => {
    const get = jest.fn(async () => SAVED);
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { get } });
    const photo = await screen.findByLabelText('Foto de perfil');
    expect(get).toHaveBeenCalledWith('u1');
    expect(photo.props.source).toEqual({ uri: SAVED, cacheKey: SAVED });
    expect(screen.getByLabelText('Alterar foto de perfil')).toBeTruthy();
  });

  test('sem foto, o painel só oferece escolher; a foto escolhida é guardada e aparece', async () => {
    const set = jest.fn(async () => SAVED);
    mockLaunchLibrary.mockResolvedValue(picked('file:///tmp/pick.jpg'));
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { set } });
    await fireEvent.press(await screen.findByLabelText('Adicionar foto de perfil'));
    expect(screen.queryByText('Remover foto')).toBeNull();
    await fireEvent.press(screen.getByText('Escolher foto'));
    expect(await screen.findByLabelText('Foto de perfil')).toBeTruthy();
    expect(set).toHaveBeenCalledWith('u1', 'file:///tmp/pick.jpg');
    // O painel fecha depois da escolha.
    expect(screen.queryByText('Escolher foto')).toBeNull();
  });

  test('cancelar o seletor não guarda nada', async () => {
    const set = jest.fn(async () => SAVED);
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { set } });
    await fireEvent.press(await screen.findByLabelText('Adicionar foto de perfil'));
    await fireEvent.press(screen.getByText('Escolher foto'));
    await waitFor(() => expect(mockLaunchLibrary).toHaveBeenCalled());
    expect(set).not.toHaveBeenCalled();
  });

  test('com foto, dá para trocar ou remover; remover volta ao avatar padrão', async () => {
    const remove = jest.fn(async () => undefined);
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { get: async () => SAVED, remove } });
    await fireEvent.press(await screen.findByLabelText('Alterar foto de perfil'));
    expect(screen.getByText('Trocar foto')).toBeTruthy();
    await fireEvent.press(screen.getByText('Remover foto'));
    expect(await screen.findByLabelText('Adicionar foto de perfil')).toBeTruthy();
    expect(remove).toHaveBeenCalledWith('u1');
    expect(screen.queryByLabelText('Foto de perfil')).toBeNull();
  });

  test('se guardar falha, avisa e o perfil continua como estava', async () => {
    const set = jest.fn(async () => {
      throw new Error('sem rede');
    });
    mockLaunchLibrary.mockResolvedValue(picked('file:///tmp/pick.jpg'));
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { set } });
    await fireEvent.press(await screen.findByLabelText('Adicionar foto de perfil'));
    await fireEvent.press(screen.getByText('Escolher foto'));
    expect(await screen.findByText('Não foi possível salvar a foto de perfil. Tente de novo.')).toBeTruthy();
    expect(screen.getByLabelText('Adicionar foto de perfil')).toBeTruthy();
    expect(screen.getByText('gabriel@example.com')).toBeTruthy();
  });

  test('se remover falha, avisa e a foto continua', async () => {
    const remove = jest.fn(async () => {
      throw new Error('sem rede');
    });
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { get: async () => SAVED, remove } });
    await fireEvent.press(await screen.findByLabelText('Alterar foto de perfil'));
    await fireEvent.press(screen.getByText('Remover foto'));
    expect(await screen.findByText('Não foi possível remover a foto de perfil. Tente de novo.')).toBeTruthy();
    expect(screen.getByLabelText('Foto de perfil')).toBeTruthy();
  });

  test('se a foto não carrega, o perfil abre com o avatar padrão', async () => {
    const get = jest.fn(async () => {
      throw new Error('sem rede');
    });
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { get } });
    expect(await screen.findByLabelText('Adicionar foto de perfil')).toBeTruthy();
    expect(screen.getByText('gabriel@example.com')).toBeTruthy();
  });

  test('galeria negada: mostra a mensagem e o atalho para os Ajustes', async () => {
    mockRequestLibrary.mockResolvedValue({ granted: false });
    await renderWithProviders(<ProfileScreen />);
    await fireEvent.press(await screen.findByLabelText('Adicionar foto de perfil'));
    await fireEvent.press(screen.getByText('Escolher foto'));
    expect(await screen.findByText('Permita o acesso à galeria nos Ajustes para escolher a foto de perfil.')).toBeTruthy();
    expect(screen.getByText('ABRIR AJUSTES')).toBeTruthy();
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
  });
});

describe('ProfileScreen · ordem dos blocos', () => {
  test('conta, total de capturas, veículo mais raro, fora do catálogo, aparência e, por último, sair', async () => {
    await renderWithProviders(<ProfileScreen />);
    await screen.findByText('gabriel@example.com');
    const tree = JSON.stringify(screen.toJSON());
    const order = ['gabriel@example.com', 'TOTAL DE CAPTURAS', 'VEÍCULO MAIS RARO', 'FORA DO CATÁLOGO', 'APARÊNCIA', 'SAIR'].map((text) =>
      tree.indexOf(`"${text}"`),
    );
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('ProfileScreen · aparência', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  const themed = (
    <ThemeProvider>
      <ProfileScreen />
    </ThemeProvider>
  );

  test('mostra Escuro e Claro, com o tema em uso marcado (escuro, sem nada salvo)', async () => {
    await renderWithProviders(themed);
    expect(await screen.findByText('APARÊNCIA')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Escuro' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByRole('tab', { name: 'Claro' }).props.accessibilityState).toEqual({ selected: false });
  });

  test('escolher Claro troca as cores da tela na hora e guarda a preferência', async () => {
    await renderWithProviders(themed);
    const email = await screen.findByText('gabriel@example.com');
    expect(email).toHaveStyle({ color: themes.dark.colors.text });
    await fireEvent.press(screen.getByRole('tab', { name: 'Claro' }));
    expect(screen.getByRole('tab', { name: 'Claro' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByText('gabriel@example.com')).toHaveStyle({ color: themes.light.colors.text });
    await waitFor(async () => expect(await AsyncStorage.getItem(THEME_KEY)).toBe('light'));
  });

  test('a preferência guardada vale ao abrir de novo, e dá para voltar ao escuro', async () => {
    await AsyncStorage.setItem(THEME_KEY, 'light');
    await renderWithProviders(themed);
    expect(await screen.findByText('gabriel@example.com')).toHaveStyle({ color: themes.light.colors.text });
    expect(screen.getByRole('tab', { name: 'Claro' }).props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByRole('tab', { name: 'Escuro' }));
    expect(screen.getByText('gabriel@example.com')).toHaveStyle({ color: themes.dark.colors.text });
    await waitFor(async () => expect(await AsyncStorage.getItem(THEME_KEY)).toBe('dark'));
  });
});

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

  test('se sair falha, mostra o aviso e continua no perfil', async () => {
    const signOut = jest.fn(async () => { throw new AuthError('unknown'); });
    await renderWithProviders(<ProfileScreen />, { auth: { signOut } });
    await screen.findByText('gabriel@example.com');
    await fireEvent.press(screen.getByText('SAIR'));
    expect(await screen.findByText('Não foi possível concluir. Tente de novo.')).toBeTruthy();
    expect(screen.getByText('gabriel@example.com')).toBeTruthy();
  });
});
