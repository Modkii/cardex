import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { photoSource } from '../data/photoSource';
import { formatDate } from '../domain/format';
import type { Sighting } from '../domain/types';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { DeleteCaptureConfirm } from './DeleteCaptureConfirm';

const SOURCE_LABEL = { camera: 'Câmera', gallery: 'Galeria' } as const;

export interface PhotoViewerProps {
  /** A captura aberta; null fecha. */
  sighting: Sighting | null;
  /** Nome do carro, para quem usa leitor de tela. */
  name: string;
  /** É a única captura do carro (muda o aviso de apagar). */
  only: boolean;
  deleting: boolean;
  /** O aviso da última tentativa de apagar que falhou. */
  deleteMessage: string | null;
  /** O erro técnico da última tentativa (só no Expo Go). */
  deleteDetail?: string | null;
  onClose: () => void;
  /** Apagar confirmado. Quem chama fecha a foto se der certo. */
  onDelete: (sighting: Sighting) => void;
}

/** A foto de uma captura na tela inteira, com a data, "Fechar" e "Deletar foto". */
export function PhotoViewer({ sighting, name, only, deleting, deleteMessage, deleteDetail = null, onClose, onDelete }: PhotoViewerProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [confirming, setConfirming] = useState(false);
  const id = sighting?.id ?? null;
  // Outra foto aberta começa sem a confirmação.
  useEffect(() => setConfirming(false), [id]);

  function close() {
    if (!deleting) onClose();
  }

  const source = sighting ? photoSource(sighting.photoUri) : null;

  return (
    <Modal visible={sighting !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      {sighting ? (
        <View
          testID="photo-viewer"
          accessibilityViewIsModal
          style={[styles.root, { paddingTop: insets.top + tokens.space.md, paddingBottom: Math.max(insets.bottom, tokens.space.md) }]}
        >
          <AppText variant="caption" muted>{`${formatDate(sighting.takenAt)} · ${SOURCE_LABEL[sighting.source]}`}</AppText>
          <View style={styles.stage}>
            {source ? (
              <Image source={source} style={styles.photo} contentFit="contain" accessibilityLabel={`Foto ampliada de ${name}`} />
            ) : (
              <AppText variant="caption" muted>
                Foto indisponível
              </AppText>
            )}
          </View>
          {confirming ? (
            <DeleteCaptureConfirm
              only={only}
              deleting={deleting}
              message={deleteMessage}
              detail={deleteDetail}
              onCancel={() => setConfirming(false)}
              onConfirm={() => onDelete(sighting)}
            />
          ) : (
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button label="Deletar foto" variant="outline" onPress={() => setConfirming(true)} />
              </View>
              <View style={styles.action}>
                <Button label="Fechar" onPress={close} />
              </View>
            </View>
          )}
        </View>
      ) : null}
    </Modal>
  );
}

const useStyles = themedStyles((theme) => ({
  root: { flex: 1, gap: tokens.space.md, paddingHorizontal: tokens.space.lg, backgroundColor: theme.colors.bg },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  actions: { flexDirection: 'row', gap: tokens.space.sm },
  action: { flex: 1 },
}));
