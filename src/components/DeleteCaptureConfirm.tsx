import { View } from 'react-native';

import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';

export interface DeleteCaptureConfirmProps {
  /** É a única captura do carro: apagar tira o carro do progresso. */
  only: boolean;
  deleting: boolean;
  /** O aviso da última tentativa que falhou. */
  message: string | null;
  /** O erro técnico, embaixo do aviso (só no Expo Go). */
  detail?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** A confirmação antes de apagar uma captura: o aviso, "Cancelar" e "Deletar". */
export function DeleteCaptureConfirm({ only, deleting, message, detail = null, onCancel, onConfirm }: DeleteCaptureConfirmProps) {
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <AppText>
        {only
          ? 'A foto e a captura serão apagadas. Era a única: o carro volta a "???" e sai do progresso. Não dá para desfazer.'
          : 'A foto e a captura serão apagadas. Não dá para desfazer.'}
      </AppText>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button label="Cancelar" variant="outline" onPress={onCancel} disabled={deleting} />
        </View>
        <View style={styles.action}>
          <Button label="Deletar" onPress={onConfirm} loading={deleting} disabled={deleting} />
        </View>
      </View>
      {message ? (
        <View style={styles.notice} accessibilityRole="alert">
          <AppText variant="caption">{message}</AppText>
          {detail ? (
            <AppText variant="caption" muted>
              {detail}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  root: { gap: tokens.space.md },
  actions: { flexDirection: 'row', gap: tokens.space.sm },
  action: { flex: 1 },
  notice: {
    gap: tokens.space.xs,
    padding: tokens.space.md,
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
}));
