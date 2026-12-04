// Tela temporária da Task 1: confirma no Expo Go que Skia, Reanimated,
// câmera e galeria funcionam. Apagada na Task 7.
import { Canvas, Circle } from '@shopify/react-native-skia';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Link } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Easing, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const CANVAS = 220;

export default function VerificationScreen() {
  const radius = useSharedValue(24);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [galleryMessage, setGalleryMessage] = useState('Nenhuma foto escolhida.');

  useEffect(() => {
    radius.value = withRepeat(
      withTiming(CANVAS / 2 - 8, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [radius]);

  async function openGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
    if (result.canceled) {
      setGalleryMessage('Seleção cancelada.');
      return;
    }
    const asset = result.assets[0];
    if (!asset) return;
    setPickedUri(asset.uri);
    setGalleryMessage(`Foto escolhida: ${asset.width} × ${asset.height} px`);
  }

  const cameraStatus =
    cameraPermission === null
      ? 'carregando…'
      : cameraPermission.granted
        ? 'concedida'
        : cameraPermission.status === 'denied'
          ? 'negada'
          : 'ainda não pedida';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/ink-lab" style={{ color: '#FFFFFF', textDecorationLine: 'underline', marginBottom: 16 }}>
          Abrir laboratório de tinta (Task 6)
        </Link>
        <Text style={styles.title}>CARDEX · VERIFICAÇÃO</Text>
        <Text style={styles.caption}>Tela temporária da Task 1 (Expo SDK 58)</Text>

        <View style={styles.block}>
          <Text style={styles.label}>1. SKIA + REANIMATED</Text>
          <Canvas style={styles.canvas}>
            <Circle cx={CANVAS / 2} cy={CANVAS / 2} r={radius} color="#FFFFFF" />
          </Canvas>
          <Text style={styles.caption}>O círculo deve pulsar continuamente.</Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.label}>2. CÂMERA</Text>
          <Text style={styles.caption}>Permissão: {cameraStatus}</Text>
          <Pressable style={styles.button} onPress={() => void requestCameraPermission()}>
            <Text style={styles.buttonText}>PEDIR PERMISSÃO DA CÂMERA</Text>
          </Pressable>
          {cameraPermission?.granted ? <CameraView style={styles.camera} facing="back" /> : null}
        </View>

        <View style={styles.block}>
          <Text style={styles.label}>3. GALERIA</Text>
          <Text style={styles.caption}>{galleryMessage}</Text>
          <Pressable style={styles.button} onPress={() => void openGallery()}>
            <Text style={styles.buttonText}>ABRIR GALERIA</Text>
          </Pressable>
          {pickedUri ? <Image source={{ uri: pickedUri }} style={styles.photo} contentFit="cover" /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#000000' },
  container: { padding: 16, gap: 16 },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', letterSpacing: 2 },
  caption: { color: '#7A7A7A', fontSize: 13 },
  block: { borderWidth: 1, borderColor: '#FFFFFF', padding: 16, gap: 12 },
  label: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', letterSpacing: 1.5 },
  canvas: { width: CANVAS, height: CANVAS, alignSelf: 'center', borderWidth: 1, borderColor: '#FFFFFF' },
  button: { borderWidth: 1, borderColor: '#FFFFFF', paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', letterSpacing: 1.5 },
  camera: { height: 220, borderWidth: 1, borderColor: '#FFFFFF' },
  photo: { height: 220, borderWidth: 1, borderColor: '#FFFFFF' },
});
