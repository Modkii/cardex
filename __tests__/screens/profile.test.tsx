import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Pressable, StyleSheet } from 'react-native';
import ProfileScreen from '../../src/app/(tabs)/profile';
import { AuthError } from '../../src/data/AuthService';
import { useSightings } from '../../src/state/SightingsContext';
import { makeSighting, renderWithProviders, testUser } from '../../src/test/providers';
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

  test('se a foto não carrega, avisa e o perfil abre com o avatar padrão', async () => {
    const get = jest.fn(async () => {
      throw new Error('sem rede');
    });
    await renderWithProviders(<ProfileScreen />, { profilePhoto: { get } });
    expect(await screen.findByText('Não foi possível carregar a foto de perfil.')).toBeTruthy();
    expect(screen.getByLabelText('Adicionar foto de perfil')).toBeTruthy();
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

describe('ProfileScreen · nome', () => {
  test('com nome, o perfil chama a pessoa pelo nome e mostra o e-mail embaixo, menor', async () => {
    await renderWithProviders(<ProfileScreen />, { user: { ...testUser, name: 'Gabriel Coelho' } });
    expect(await screen.findByText('Gabriel Coelho')).toBeTruthy();
    expect(screen.getByLabelText('Alterar nome')).toBeTruthy();
    expect(screen.queryByText('Adicionar nome')).toBeNull();
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf('"Gabriel Coelho"')).toBeLessThan(tree.indexOf('"gabriel@example.com"'));
  });

  test('sem nome, oferece adicionar; o nome salvo aparece e o painel fecha', async () => {
    const updateName = jest.fn(async (name: string) => ({ ...testUser, name }));
    await renderWithProviders(<ProfileScreen />, { auth: { updateName } });
    await fireEvent.press(await screen.findByText('Adicionar nome'));
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Gabriel Coelho');
    await fireEvent.press(screen.getByText('SALVAR'));
    expect(updateName).toHaveBeenCalledWith('Gabriel Coelho');
    expect(await screen.findByText('Gabriel Coelho')).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText('Nome')).toBeNull());
  });

  test('o campo começa com o nome atual', async () => {
    await renderWithProviders(<ProfileScreen />, { user: { ...testUser, name: 'Gabriel' } });
    await fireEvent.press(await screen.findByLabelText('Alterar nome'));
    expect(screen.getByLabelText('Nome').props.value).toBe('Gabriel');
  });

  test('nome inválido ou sem rede: mostra o aviso e o painel continua aberto', async () => {
    const updateName = jest.fn(async () => {
      throw new AuthError('invalid_name');
    });
    await renderWithProviders(<ProfileScreen />, { auth: { updateName } });
    await fireEvent.press(await screen.findByText('Adicionar nome'));
    await fireEvent.press(screen.getByText('SALVAR'));
    expect(await screen.findByText('Escreva um nome de 1 a 40 caracteres.')).toBeTruthy();
    expect(screen.getByLabelText('Nome')).toBeTruthy();
  });
});

describe('ProfileScreen · nível', () => {
  test('sem capturas: nível 0, borda Comum, a barra até o nível 1 e a próxima borda', async () => {
    await renderWithProviders(<ProfileScreen />);
    expect(await screen.findByText('Nível 0')).toBeTruthy();
    expect(screen.getByText('Borda Comum')).toBeTruthy();
    expect(screen.getByText('0 de 22 XP')).toBeTruthy();
    expect(screen.getByText('faltam 22 para o nível 1')).toBeTruthy();
    expect(screen.getByText('Borda Rara: nível 11 e 0 de 5 Raras')).toBeTruthy();
  });

  test('cada versão conta uma vez; foto repetida, fora do catálogo e versão removida não dão XP', async () => {
    const sightings = [
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: null, customName: 'Fusca do vizinho' }),
      makeSighting({ generationId: 'versao-removida' }),
    ];
    await renderWithProviders(<ProfileScreen />, { sightings });
    // Só o 993 (Lendário): 80 XP.
    expect(await screen.findByText('Nível 3')).toBeTruthy();
    expect(screen.getByText('2 de 34 XP')).toBeTruthy();
  });

  test('a borda fica em volta da foto, sem foto a inicial continua, e o VoiceOver lê o nome da borda', async () => {
    await renderWithProviders(<ProfileScreen />);
    await screen.findByText('Nível 0');
    const button = screen.getByLabelText('Adicionar foto de perfil');
    expect(button.props.accessibilityValue).toEqual({ text: 'Borda Comum' });
    // O círculo da borda tem 136 pontos (a foto de 72 no meio), para o anel de tinta ficar largo.
    expect(StyleSheet.flatten(screen.getByTestId('level-ring').props.style)).toMatchObject({ width: 136, height: 136 });
    expect(screen.getByText('G')).toBeTruthy();
  });

  test('sem foto, a tinta não aparece por dentro do círculo da foto: o miolo é opaco', async () => {
    await renderWithProviders(<ProfileScreen />);
    await screen.findByText('Nível 0');
    const photo = StyleSheet.flatten(screen.getByTestId('level-photo').props.style);
    expect(photo.backgroundColor).toBe(themes.dark.colors.bg);
  });

  test('carregando: o nível mostra — e não há borda', async () => {
    await renderWithProviders(<ProfileScreen />, { repository: { list: () => new Promise(() => {}) } });
    expect(await screen.findByText('Nível —')).toBeTruthy();
    expect(screen.queryByTestId('level-ring')).toBeNull();
  });

  test('apagar uma captura baixa o nível na hora', async () => {
    const a = makeSighting({ generationId: 'porsche-911-993' });
    const b = makeSighting({ generationId: 'lamborghini-diablo-vt' });
    function WithDelete() {
      const { remove } = useSightings();
      return (
        <>
          <ProfileScreen />
          <Pressable accessibilityLabel="apagar b" onPress={() => void remove(b.id)} />
        </>
      );
    }
    await renderWithProviders(<WithDelete />, { sightings: [b, a] });
    // Dois Lendários: 160 XP.
    expect(await screen.findByText('Nível 5')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('apagar b'));
    expect(await screen.findByText('Nível 3')).toBeTruthy();
  });
});

describe('ProfileScreen · ordem dos blocos', () => {
  test('conta, nível, total de capturas, veículo mais raro, fora do catálogo, aparência e, por último, sair', async () => {
    await renderWithProviders(<ProfileScreen />);
    await screen.findByText('gabriel@example.com');
    const tree = JSON.stringify(screen.toJSON());
    const order = ['gabriel@example.com', 'Nível 0', 'TOTAL DE CAPTURAS', 'VEÍCULO MAIS RARO', 'FORA DO CATÁLOGO', 'APARÊNCIA', 'SAIR'].map((text) =>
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
    const name = await screen.findByText('Adicionar nome');
    expect(name).toHaveStyle({ color: themes.dark.colors.text });
    await fireEvent.press(screen.getByRole('tab', { name: 'Claro' }));
    expect(screen.getByRole('tab', { name: 'Claro' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByText('Adicionar nome')).toHaveStyle({ color: themes.light.colors.text });
    await waitFor(async () => expect(await AsyncStorage.getItem(THEME_KEY)).toBe('light'));
  });

  test('a preferência guardada vale ao abrir de novo, e dá para voltar ao escuro', async () => {
    await AsyncStorage.setItem(THEME_KEY, 'light');
    await renderWithProviders(themed);
    expect(await screen.findByText('Adicionar nome')).toHaveStyle({ color: themes.light.colors.text });
    expect(screen.getByRole('tab', { name: 'Claro' }).props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByRole('tab', { name: 'Escuro' }));
    expect(screen.getByText('Adicionar nome')).toHaveStyle({ color: themes.dark.colors.text });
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
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('Porsche · 911 · 993')).toBeTruthy();
    expect(screen.getByText('Fusca azul')).toBeTruthy();
  });

  test('o total é o mesmo número da tela inicial: versões capturadas, sem contar foto repetida nem captura fora do catálogo', async () => {
    const sightings = [
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-996' }),
      makeSighting({ generationId: null, customName: 'Fusca azul' }),
    ];
    await renderWithProviders(<ProfileScreen />, { sightings });
    await screen.findByText('gabriel@example.com');
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.queryByText('4')).toBeNull();
  });

  test('captura de geração que saiu do catálogo aparece na lista fora do catálogo', async () => {
    const sightings = [
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'geracao-removida' }),
    ];
    await renderWithProviders(<ProfileScreen />, { sightings });
    expect(await screen.findByText('1')).toBeTruthy();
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

  test('não diz onde as capturas ficam guardadas (o Gabriel pediu para tirar)', async () => {
    const local = await renderWithProviders(<ProfileScreen />);
    await screen.findByText('gabriel@example.com');
    expect(screen.queryByText('Capturas salvas só neste aparelho')).toBeNull();
    await local.unmount();
    await renderWithProviders(<ProfileScreen />, { storage: 'cloud' });
    await screen.findByText('gabriel@example.com');
    expect(screen.queryByText('Capturas salvas na nuvem')).toBeNull();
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
