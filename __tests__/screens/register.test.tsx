import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { testCatalog } from '../../src/catalog/fixture';
import RegisterScreen from '../../src/app/register';
import type { AuthService } from '../../src/data/AuthService';
import { ServicesProvider, type Services } from '../../src/data/services';
import type { SightingsRepository } from '../../src/data/SightingsRepository';
import type { NewSighting, Sighting } from '../../src/domain/types';
import { AuthProvider } from '../../src/state/AuthContext';
import { SightingsProvider } from '../../src/state/SightingsContext';
import { noProfilePhoto } from '../../src/data/ProfilePhotoStore';
import { noShowroom } from '../../src/data/ShowroomStore';

const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
const mockSetParams = jest.fn();
let mockParams: Record<string, string> = { photoUri: 'file:///pic.jpg', source: 'gallery' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn(), dismissTo: mockDismissTo, setParams: mockSetParams }),
  useLocalSearchParams: () => mockParams,
}));

const mockLaunchLibrary = jest.fn();
const mockRequestLibrary = jest.fn(async () => ({ granted: true }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
  requestMediaLibraryPermissionsAsync: () => mockRequestLibrary(),
}));

const user = { id: 'u1', email: 'gabriel@example.com' };

function savedFrom(input: NewSighting): Sighting {
  return {
    id: 's-new',
    userId: 'u1',
    generationId: input.generationId,
    customName: input.customName,
    photoUri: 'file:///doc/sightings/s-new.jpg',
    takenAt: input.takenAt,
    source: input.source,
    lat: null,
    lng: null,
    createdAt: '2026-03-01T00:00:00.000Z',
  };
}

async function renderRegister(add: SightingsRepository['add'], { list = async () => [] }: { list?: SightingsRepository['list'] } = {}) {
  const auth: AuthService = {
    getCurrentUser: jest.fn(async () => user),
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    updateName: jest.fn(),
  };
  const sightings: SightingsRepository = { list: jest.fn(list), add, remove: jest.fn(async () => undefined) };
  const services: Services = { auth, sightings, catalog: testCatalog, storage: 'local', profilePhoto: noProfilePhoto, showroom: noShowroom };
  await render(
    <ServicesProvider services={services}>
      <AuthProvider>
        <SightingsProvider>
          <RegisterScreen />
        </SightingsProvider>
      </AuthProvider>
    </ServicesProvider>,
  );
  await screen.findByText('REGISTRAR');
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { photoUri: 'file:///pic.jpg', source: 'gallery' };
  mockRequestLibrary.mockResolvedValue({ granted: true });
});

describe('RegisterScreen · trocar a foto ou sair', () => {
  test('foto da câmera: "Retirar a foto" volta para a câmera', async () => {
    mockParams = { photoUri: 'file:///pic.jpg', source: 'camera' };
    const add = jest.fn();
    await renderRegister(add);
    await fireEvent.press(screen.getByText('RETIRAR A FOTO'));
    expect(mockReplace).toHaveBeenCalledWith('/camera');
    expect(add).not.toHaveBeenCalled();
  });

  test('foto da galeria: "Trocar a foto" abre a galeria e troca a foto da tela', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///outra.jpg' }] });
    await renderRegister(jest.fn());
    expect(screen.queryByText('RETIRAR A FOTO')).toBeNull();
    await fireEvent.press(screen.getByText('TROCAR A FOTO'));
    await waitFor(() => expect(mockSetParams).toHaveBeenCalledWith({ photoUri: 'file:///outra.jpg' }));
  });

  test('fechar a galeria sem escolher deixa a foto como estava', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await renderRegister(jest.fn());
    await fireEvent.press(screen.getByText('TROCAR A FOTO'));
    await waitFor(() => expect(mockLaunchLibrary).toHaveBeenCalled());
    expect(mockSetParams).not.toHaveBeenCalled();
  });

  test('galeria negada: avisa e não abre a galeria', async () => {
    mockRequestLibrary.mockResolvedValue({ granted: false });
    await renderRegister(jest.fn());
    await fireEvent.press(screen.getByText('TROCAR A FOTO'));
    expect(await screen.findByText('Permita o acesso à galeria nos Ajustes para escolher fotos de carros.')).toBeTruthy();
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
  });

  test('"Voltar ao menu" sai sem salvar e volta para a tela Cardex', async () => {
    const add = jest.fn();
    await renderRegister(add);
    await fireEvent.press(screen.getByText('VOLTAR AO MENU'));
    expect(mockDismissTo).toHaveBeenCalledWith('/');
    expect(add).not.toHaveBeenCalled();
  });
});

describe('RegisterScreen', () => {
  test('a busca pede marca, modelo ou versão', async () => {
    await renderRegister(jest.fn());
    expect(screen.getByPlaceholderText('Marca, modelo ou versão')).toBeTruthy();
  });

  test('registrar uma versão chama add uma vez com generationId e source e abre o card', async () => {
    const add = jest.fn(async (_userId: string, input: NewSighting) => savedFrom(input));
    await renderRegister(add);
    expect(screen.getByRole('button', { name: 'REGISTRAR' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), '993');
    await fireEvent.press(await screen.findByText('Porsche · 911 · 993'));
    await fireEvent.press(screen.getByText('REGISTRAR'));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(add).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        generationId: 'porsche-911-993',
        customName: null,
        source: 'gallery',
        sourcePhotoUri: 'file:///pic.jpg',
        lat: null,
        lng: null,
      }),
    );
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/card/[generationId]',
        params: { generationId: 'porsche-911-993', notice: '+80 XP · Subiu para o nível 3' },
      }),
    );
  });

  test('versão que já estava na Cardex: o aviso diz que não deu XP', async () => {
    const add = jest.fn(async (_userId: string, input: NewSighting) => savedFrom(input));
    await renderRegister(add, { list: async () => [savedFrom({ generationId: 'porsche-911-993', customName: null, sourcePhotoUri: '', takenAt: '2026-01-01T00:00:00.000Z', source: 'camera', lat: null, lng: null })] });
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), '993');
    await fireEvent.press(await screen.findByText('Porsche · 911 · 993'));
    await fireEvent.press(screen.getByText('REGISTRAR'));
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/card/[generationId]',
        params: { generationId: 'porsche-911-993', notice: 'Já estava na sua Cardex: sem XP novo' },
      }),
    );
  });

  test('sem as capturas carregadas, o card abre sem aviso', async () => {
    const add = jest.fn(async (_userId: string, input: NewSighting) => savedFrom(input));
    await renderRegister(add, { list: async () => { throw new Error('sem rede'); } });
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), '993');
    await fireEvent.press(await screen.findByText('Porsche · 911 · 993'));
    await fireEvent.press(screen.getByText('REGISTRAR'));
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({ pathname: '/card/[generationId]', params: { generationId: 'porsche-911-993' } }),
    );
  });

  test('se salvar falha, avisa para conferir a conexão e deixa tentar de novo', async () => {
    const add = jest
      .fn<Promise<Sighting>, [string, NewSighting]>()
      .mockRejectedValueOnce(new Error('sem rede'))
      .mockImplementation(async (_userId, input) => savedFrom(input));
    await renderRegister(add);
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), '993');
    await fireEvent.press(await screen.findByText('Porsche · 911 · 993'));
    await fireEvent.press(screen.getByText('REGISTRAR'));
    expect(await screen.findByText('Não foi possível salvar a captura. Verifique a conexão e tente de novo.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'REGISTRAR' })).toBeEnabled());
    await fireEvent.press(screen.getByText('REGISTRAR'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(add).toHaveBeenCalledTimes(2);
  });

  test('toque duplo em Registrar chama add uma vez só', async () => {
    let finish: ((s: Sighting) => void) | undefined;
    const add = jest.fn(
      (_userId: string, input: NewSighting) =>
        new Promise<Sighting>((resolve) => {
          finish = () => resolve(savedFrom(input));
        }),
    );
    await renderRegister(add);
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), '993');
    await fireEvent.press(await screen.findByText('Porsche · 911 · 993'));
    const button = screen.getByText('REGISTRAR');
    await fireEvent.press(button);
    await fireEvent.press(button);
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    finish?.(savedFrom({ generationId: 'porsche-911-993', customName: null, sourcePhotoUri: '', takenAt: '', source: 'gallery', lat: null, lng: null }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(add).toHaveBeenCalledTimes(1);
  });

  test('mudar a busca depois de escolher desfaz a escolha (não salva um carro que sumiu da lista)', async () => {
    const add = jest.fn(async (_userId: string, input: NewSighting) => savedFrom(input));
    await renderRegister(add);
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), '911');
    await fireEvent.press(await screen.findByText('Porsche · 911 · 993'));
    expect(screen.getByRole('button', { name: 'REGISTRAR' })).toBeEnabled();
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), 'huracan');
    expect(await screen.findByText('Lamborghini · Huracán · LP610-4')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'REGISTRAR' })).toBeDisabled();
    await fireEvent.press(screen.getByText('REGISTRAR'));
    expect(add).not.toHaveBeenCalled();
  });

  test('fora do catálogo exige o nome do carro e salva com generationId nulo', async () => {
    mockParams = { photoUri: 'file:///cam.jpg', source: 'camera' };
    const add = jest.fn(async (_userId: string, input: NewSighting) => savedFrom(input));
    await renderRegister(add);
    await fireEvent.press(screen.getByText('Não está na lista'));
    await fireEvent.press(screen.getByText('REGISTRAR'));
    expect(await screen.findByText('Digite o nome do carro.')).toBeTruthy();
    expect(add).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Nome do carro'), 'Fusca azul');
    await fireEvent.press(screen.getByText('REGISTRAR'));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(add).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ generationId: null, customName: 'Fusca azul', source: 'camera', sourcePhotoUri: 'file:///cam.jpg' }),
    );
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/profile'));
  });
});
