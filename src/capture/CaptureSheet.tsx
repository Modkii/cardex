import { Linking, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Sheet, SheetAction } from '@/components/Sheet';
import { tokens } from '@/theme/tokens';

import { useCapture } from './useCapture';

export interface CaptureSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Painel do botão CAPTURAR: importar uma foto da biblioteca ou abrir a câmera. */
export function CaptureSheet({ visible, onClose }: CaptureSheetProps) {
  const flow = useCapture(onClose);

  function close() {
    flow.clearMessage();
    onClose();
  }

  return (
    <Sheet visible={visible} title="Capturar" onClose={close}>
      <SheetAction
        title="Importar da biblioteca"
        detail="Escolher uma foto que já está no aparelho"
        onPress={flow.openLibrary}
        disabled={flow.busy}
      />
      <SheetAction title="Câmera" detail="Fotografar um carro agora" onPress={flow.openCamera} disabled={flow.busy} />
      {flow.message ? (
        <View style={{ gap: tokens.space.md, paddingTop: tokens.space.sm }} accessibilityRole="alert">
          <AppText variant="caption">{flow.message}</AppText>
          <Button label="Abrir Ajustes" variant="outline" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}
    </Sheet>
  );
}
