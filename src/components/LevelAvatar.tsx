import { View } from 'react-native';

import type { Rarity } from '../domain/types';
import { Suminagashi } from '../ink/Suminagashi';
import { themedStyles } from '../theme/theme';
import { Avatar, AVATAR_SIZE } from './Avatar';

/**
 * Lado do círculo da borda. A tinta dos cards foi feita em volta de uma foto no
 * meio (56% do lado nos quadros da grade); aqui a foto ocupa 64%. Ajustar no iPhone.
 */
export const RING_SIZE = 112;

/** A mesma composição em todo perfil: a borda não muda de desenho a cada abertura. */
const RING_SEED = 7;

export interface LevelAvatarProps {
  uri: string | null;
  name: string;
  /** Raridade da borda do nível; null enquanto o nível não é conhecido (só a foto). */
  border: Rarity | null;
  /** A tinta balança só com a tela à vista. */
  animated: boolean;
}

/** A foto de perfil dentro da borda do nível: a tinta da raridade num círculo (spec, 12.4). */
export function LevelAvatar({ uri, name, border, animated }: LevelAvatarProps) {
  const styles = useStyles();
  if (border === null) return <Avatar uri={uri} name={name} />;

  return (
    <View
      testID="level-ring"
      style={{
        width: RING_SIZE,
        height: RING_SIZE,
        borderRadius: RING_SIZE / 2,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Suminagashi rarity={border} width={RING_SIZE} height={RING_SIZE} animated={animated} seed={RING_SEED} />
      </View>
      {/* O fundo do avatar é translúcido: sem um miolo opaco, a tinta apareceria por dentro da foto. */}
      <View testID="level-photo" style={styles.photo}>
        <Avatar uri={uri} name={name} size={AVATAR_SIZE} />
      </View>
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  photo: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
    backgroundColor: theme.colors.bg,
  },
}));
