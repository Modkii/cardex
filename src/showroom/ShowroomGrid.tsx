import { Image } from 'expo-image';
import { Pressable, View, useWindowDimensions, type AccessibilityActionEvent } from 'react-native';

import { AppText } from '../components/AppText';
import { photoSource } from '../data/photoSource';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';

const GAP = tokens.space.sm;
/** No celular, cinco por linha; em tela larga, quantos couberem sem passar deste lado. */
const PHONE_COLUMNS = 5;
const MAX_SLOT = 84;
/** A borda na cor da raridade: um pouco mais grossa que a linha comum, para a cor aparecer. */
const RARITY_BORDER = 1.5;

/** Lado do espaço e número de colunas para a largura disponível. */
export function showroomGrid(available: number): { columns: number; size: number } {
  const columns = Math.max(PHONE_COLUMNS, Math.ceil((available + GAP) / (MAX_SLOT + GAP)));
  const size = Math.max(0, Math.floor((available - GAP * (columns - 1)) / columns));
  return { columns, size };
}

/** O que um espaço com card mostra. */
export interface ShowroomCard {
  id: string;
  name: string;
  /** Cor da raridade (a primeira, no Mítico). */
  color: string;
  rarityLabel: string;
  /** Foto mais recente do carro, ou null. */
  photoUri: string | null;
}

export interface ShowroomGridProps {
  cards: readonly (ShowroomCard | null)[];
  /** Enquanto a showroom guardada não foi lida, os espaços não respondem. */
  disabled: boolean;
  onPress: (index: number) => void;
  onLongPress: (index: number) => void;
}

/** Os espaços da showroom: a foto do carro com a borda na cor da raridade, ou um espaço tracejado vazio. */
export function ShowroomGrid({ cards, disabled, onPress, onLongPress }: ShowroomGridProps) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { size } = showroomGrid(width - tokens.space.lg * 2);

  return (
    <View style={styles.grid}>
      {cards.map((card, index) =>
        card ? (
          <Pressable
            key={index}
            testID={`showroom-slot-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`${card.name}, na showroom`}
            accessibilityHint="Toque para abrir o card. Segure para trocar ou retirar."
            accessibilityState={{ disabled }}
            accessibilityActions={[{ name: 'activate' }, { name: 'longpress', label: 'Trocar ou retirar' }]}
            onAccessibilityAction={(event: AccessibilityActionEvent) =>
              event.nativeEvent.actionName === 'longpress' ? onLongPress(index) : onPress(index)
            }
            disabled={disabled}
            onPress={() => onPress(index)}
            onLongPress={() => onLongPress(index)}
            style={({ pressed }) => [
              styles.slot,
              styles.filled,
              { width: size, height: size, borderColor: card.color },
              pressed && styles.pressed,
            ]}
          >
            {card.photoUri ? (
              <Image source={photoSource(card.photoUri)} style={styles.photo} contentFit="cover" />
            ) : (
              <AppText variant="label" uppercase numberOfLines={3} style={styles.fallback}>
                {card.name}
              </AppText>
            )}
          </Pressable>
        ) : (
          <Pressable
            key={index}
            testID={`showroom-slot-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`Espaço ${index + 1} da showroom, vazio`}
            accessibilityHint="Toque para escolher um card."
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => onPress(index)}
            style={({ pressed }) => [styles.slot, styles.empty, { width: size, height: size }, pressed && styles.pressed]}
          >
            <AppText variant="lead" muted>
              +
            </AppText>
          </Pressable>
        ),
      )}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: tokens.radii.md,
    backgroundColor: theme.colors.surface,
  },
  // Tracejado: o espaço existe, o card ainda não.
  empty: { borderWidth: tokens.border, borderStyle: 'dashed', borderColor: theme.colors.hairline },
  filled: { borderWidth: RARITY_BORDER },
  photo: { width: '100%', height: '100%' },
  fallback: { padding: tokens.space.xs, textAlign: 'center' },
  pressed: { opacity: 0.7 },
}));
