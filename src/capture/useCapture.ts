/**
 * Os dois caminhos de uma captura: a câmera do app e uma foto da biblioteca.
 * Os dois terminam na tela de registro (`/register`), onde se escolhe o carro.
 */
import { useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';

export const CAMERA_DENIED = 'Permita o acesso à câmera nos Ajustes para fotografar carros.';
export const GALLERY_DENIED = 'Permita o acesso à galeria nos Ajustes para escolher fotos de carros.';

export interface CaptureFlow {
  openCamera: () => void;
  openLibrary: () => void;
  /** Aviso de permissão negada, ou null. */
  message: string | null;
  /** true enquanto um dos caminhos está pedindo permissão ou com o seletor aberto. */
  busy: boolean;
  clearMessage: () => void;
}

/** `onLeave` é chamado logo antes de sair para a câmera ou para o registro (fecha o painel de captura). */
export function useCapture(onLeave: () => void = () => undefined): CaptureFlow {
  const router = useRouter();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function camera() {
    const permission = cameraPermission?.granted ? cameraPermission : await requestCameraPermission();
    if (!permission.granted) {
      setMessage(CAMERA_DENIED);
      return;
    }
    setMessage(null);
    onLeave();
    router.push('/camera');
  }

  async function library() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage(GALLERY_DENIED);
      return;
    }
    setMessage(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;
    onLeave();
    router.push({ pathname: '/register', params: { photoUri: asset.uri, source: 'gallery' } });
  }

  function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    action()
      // Seletor ou permissão que falha não pode deixar o painel travado em "ocupado".
      .catch(() => undefined)
      .finally(() => setBusy(false));
  }

  return {
    openCamera: () => run(camera),
    openLibrary: () => run(library),
    message,
    busy,
    clearMessage: () => setMessage(null),
  };
}
