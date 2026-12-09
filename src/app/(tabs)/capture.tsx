import { Linking, View } from 'react-native';

import { useCapture } from '@/capture/useCapture';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { tokens } from '@/theme/tokens';

export default function CaptureScreen() {
  const flow = useCapture();

  return (
    <Screen eyebrow="Cardex" title="Capturar">
      <AppText muted>Fotografe um carro na rua ou escolha uma foto da galeria para registrar no seu Cardex.</AppText>
      <Button label="Câmera" onPress={flow.openCamera} disabled={flow.busy} />
      <Button label="Galeria" variant="outline" onPress={flow.openLibrary} disabled={flow.busy} />
      {flow.message ? (
        <View style={{ gap: tokens.space.md }} accessibilityRole="alert">
          <AppText variant="caption">{flow.message}</AppText>
          <Button label="Abrir Ajustes" variant="outline" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}
    </Screen>
  );
}
