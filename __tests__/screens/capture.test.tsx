import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import CaptureScreen from '../../src/app/(tabs)/capture';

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

beforeEach(() => {
  jest.clearAllMocks();
  mockCameraPermission = null;
  mockRequestLibrary.mockResolvedValue(granted);
});

describe('CaptureScreen · galeria', () => {
  test('cancelar o picker não navega', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await render(<CaptureScreen />);
    await fireEvent.press(screen.getByText('GALERIA'));
    await waitFor(() => expect(mockLaunchLibrary).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('foto escolhida abre o registro com a foto e a origem', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///pic.jpg', width: 10, height: 10 }] });
    await render(<CaptureScreen />);
    await fireEvent.press(screen.getByText('GALERIA'));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/register', params: { photoUri: 'file:///pic.jpg', source: 'gallery' } }),
    );
  });

  test('permissão da galeria negada mostra a mensagem exata e abre os Ajustes', async () => {
    mockRequestLibrary.mockResolvedValue(denied);
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await render(<CaptureScreen />);
    await fireEvent.press(screen.getByText('GALERIA'));
    expect(await screen.findByText('Permita o acesso à galeria nos Ajustes para escolher fotos de carros.')).toBeTruthy();
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('ABRIR AJUSTES'));
    expect(openSettings).toHaveBeenCalled();
    openSettings.mockRestore();
  });
});

describe('CaptureScreen · câmera', () => {
  test('permissão concedida abre a câmera', async () => {
    mockRequestCamera.mockResolvedValue(granted);
    await render(<CaptureScreen />);
    await fireEvent.press(screen.getByText('CÂMERA'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/camera'));
  });

  test('permissão negada mostra a mensagem exata', async () => {
    mockRequestCamera.mockResolvedValue(denied);
    await render(<CaptureScreen />);
    await fireEvent.press(screen.getByText('CÂMERA'));
    expect(await screen.findByText('Permita o acesso à câmera nos Ajustes para fotografar carros.')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
