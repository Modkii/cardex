import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { CaptureSheet } from '../../src/capture/CaptureSheet';

type Permission = { granted: boolean; status: 'granted' | 'denied' | 'undetermined'; canAskAgain: boolean };
const granted: Permission = { granted: true, status: 'granted', canAskAgain: true };
const denied: Permission = { granted: false, status: 'denied', canAskAgain: false };

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }) }));

let mockCameraPermission: Permission | null = null;
const mockRequestCamera = jest.fn<Promise<Permission>, []>();
jest.mock('expo-camera', () => ({
  useCameraPermissions: () => [mockCameraPermission, mockRequestCamera],
  CameraView: () => null,
}));

const mockLaunchLibrary = jest.fn();
const mockRequestLibrary = jest.fn<Promise<Permission>, []>();
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
  requestMediaLibraryPermissionsAsync: () => mockRequestLibrary(),
}));

const onClose = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockCameraPermission = null;
  mockRequestLibrary.mockResolvedValue(granted);
});

describe('painel de captura', () => {
  test('fechado não mostra nada; aberto mostra as duas opções', async () => {
    const closed = await render(<CaptureSheet visible={false} onClose={onClose} />);
    expect(screen.queryByText('Importar da biblioteca')).toBeNull();
    await closed.unmount();
    await render(<CaptureSheet visible onClose={onClose} />);
    expect(screen.getByText('Importar da biblioteca')).toBeTruthy();
    expect(screen.getByText('Câmera')).toBeTruthy();
  });

  test('tocar fora fecha o painel', async () => {
    await render(<CaptureSheet visible onClose={onClose} />);
    await fireEvent.press(screen.getByLabelText('Fechar'));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('painel de captura · biblioteca', () => {
  test('cancelar o seletor não navega nem fecha o painel', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await render(<CaptureSheet visible onClose={onClose} />);
    await fireEvent.press(screen.getByText('Importar da biblioteca'));
    await waitFor(() => expect(mockLaunchLibrary).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('foto escolhida fecha o painel e abre o registro com a foto e a origem', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///pic.jpg', width: 10, height: 10 }] });
    await render(<CaptureSheet visible onClose={onClose} />);
    await fireEvent.press(screen.getByText('Importar da biblioteca'));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/register', params: { photoUri: 'file:///pic.jpg', source: 'gallery' } }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  test('permissão da galeria negada mostra a mensagem exata e abre os Ajustes', async () => {
    mockRequestLibrary.mockResolvedValue(denied);
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await render(<CaptureSheet visible onClose={onClose} />);
    await fireEvent.press(screen.getByText('Importar da biblioteca'));
    expect(await screen.findByText('Permita o acesso à galeria nos Ajustes para escolher fotos de carros.')).toBeTruthy();
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('ABRIR AJUSTES'));
    expect(openSettings).toHaveBeenCalled();
    openSettings.mockRestore();
  });
});

describe('painel de captura · câmera', () => {
  test('permissão concedida fecha o painel e abre a câmera', async () => {
    mockRequestCamera.mockResolvedValue(granted);
    await render(<CaptureSheet visible onClose={onClose} />);
    await fireEvent.press(screen.getByText('Câmera'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/camera'));
    expect(onClose).toHaveBeenCalled();
  });

  test('permissão negada mostra a mensagem exata e não navega', async () => {
    mockRequestCamera.mockResolvedValue(denied);
    await render(<CaptureSheet visible onClose={onClose} />);
    await fireEvent.press(screen.getByText('Câmera'));
    expect(await screen.findByText('Permita o acesso à câmera nos Ajustes para fotografar carros.')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
