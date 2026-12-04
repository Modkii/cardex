import { useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { tokens } from '@/theme/tokens';

export const CAMERA_DENIED = 'Permita o acesso à câmera nos Ajustes para fotografar carros.';
export const GALLERY_DENIED = 'Permita o acesso à galeria nos Ajustes para escolher fotos de carros.';

export default function CaptureScreen() {
  const router = useRouter();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function openCamera() {
    const permission = cameraPermission?.granted ? cameraPermission : await requestCameraPermission();
    if (!permission.granted) {
      setMessage(CAMERA_DENIED);
      return;
    }
    setMessage(null);
    router.push('/camera');
  }

  async function openGallery() {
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
    router.push({ pathname: '/register', params: { photoUri: asset.uri, source: 'gallery' } });
  }

  function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    action().finally(() => setBusy(false));
  }

  return (
    <Screen eyebrow="Cardex" title="Capturar">
      <AppText muted>Fotografe um carro na rua ou escolha uma foto da galeria para registrar no seu Cardex.</AppText>
      <Button label="Câmera" onPress={() => run(openCamera)} disabled={busy} />
      <Button label="Galeria" variant="outline" onPress={() => run(openGallery)} disabled={busy} />
      {message ? (
        <View style={styles.notice} accessibilityRole="alert">
          <AppText variant="caption">{message}</AppText>
          <Button label="Abrir Ajustes" variant="outline" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderWidth: tokens.border,
    borderColor: tokens.colors.line,
    padding: tokens.space.md,
    gap: tokens.space.md,
  },
});
