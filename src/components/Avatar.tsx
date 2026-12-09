import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { photoSource } from '../data/photoSource';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export const AVATAR_SIZE = 72;

export interface AvatarProps {
  /** Foto do usuário, ou null para o avatar padrão. */
  uri: string | null;
  /** Texto de onde sai a inicial do avatar padrão (o e-mail). */
  name: string;
  size?: number;
}

/** Foto de perfil redonda. Sem foto, um círculo com a inicial do usuário. */
export function Avatar({ uri, name, size = AVATAR_SIZE }: AvatarProps) {
  const styles = useStyles();
  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      {uri ? (
        <Image source={photoSource(uri)} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Foto de perfil" />
      ) : (
        <AppText variant="title" muted>
          {initial}
        </AppText>
      )}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
}));
