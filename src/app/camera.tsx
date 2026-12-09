import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CAMERA_DENIED } from '@/capture/useCapture';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { themedStyles } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

export default function CameraScreen() {
  const router = useRouter();
  const styles = useStyles();
  const camera = useRef<CameraView>(null);
  const [permission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);

  async function shoot() {
    if (taking || !ready) return;
    setTaking(true);
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 1 });
      if (!photo) return;
      router.replace({ pathname: '/register', params: { photoUri: photo.uri, source: 'camera' } });
    } finally {
      setTaking(false);
    }
  }

  if (permission === null) return null;

  if (!permission.granted) {
    return (
      <Screen eyebrow="Cardex" title="Câmera">
        <AppText variant="caption">{CAMERA_DENIED}</AppText>
        <Button label="Abrir Ajustes" variant="outline" onPress={() => void Linking.openSettings()} />
        <Button label="Cancelar" variant="outline" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <CameraView ref={camera} style={styles.camera} facing="back" onCameraReady={() => setReady(true)} />
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.side}>
          <AppText variant="label" uppercase>
            Cancelar
          </AppText>
        </Pressable>
        <Pressable
          onPress={() => void shoot()}
          accessibilityRole="button"
          accessibilityLabel="Fotografar"
          accessibilityState={{ disabled: !ready || taking }}
          disabled={!ready || taking}
          style={({ pressed }) => [styles.shutter, (pressed || taking) && styles.shutterPressed]}
        >
          <View style={styles.shutterInner} />
        </Pressable>
        <View style={styles.side} />
      </View>
    </SafeAreaView>
  );
}

const SHUTTER = 72;

const useStyles = themedStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  camera: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.lg,
  },
  side: { width: 88 },
  shutter: {
    width: SHUTTER,
    height: SHUTTER,
    borderRadius: SHUTTER / 2,
    borderWidth: tokens.border,
    borderColor: theme.colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: { backgroundColor: theme.colors.surfaceStrong },
  shutterInner: {
    width: SHUTTER - 16,
    height: SHUTTER - 16,
    borderRadius: (SHUTTER - 16) / 2,
    backgroundColor: theme.colors.text,
  },
}));
