import { View, useWindowDimensions } from 'react-native';

import type { Collection } from '../domain/types';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';

const GAP = tokens.space.sm;
/** No celular, cinco por linha; em tela larga, quantos couberem sem passar deste lado. */
const PHONE_COLUMNS = 5;
const MAX_SLOT = 84;

/** Lado do espaço e número de colunas para a largura disponível. */
export function badgeGrid(available: number): { columns: number; size: number } {
  const columns = Math.max(PHONE_COLUMNS, Math.ceil((available + GAP) / (MAX_SLOT + GAP)));
  const size = Math.max(0, Math.floor((available - GAP * (columns - 1)) / columns));
  return { columns, size };
}

/**
 * Espaços reservados para os badges: um por coleção, porque o badge é o
 * prêmio de completar a coleção. Ainda não há arte nem regra de conquista,
 * então todos ficam vazios (spec, seção 11.4).
 */
export function BadgeSlots({ collections }: { collections: Collection[] }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { size } = badgeGrid(width - tokens.space.lg * 2);

  return (
    <View style={styles.grid}>
      {collections.map((collection) => (
        <View
          key={collection.id}
          testID={`badge-slot-${collection.id}`}
          accessible
          accessibilityLabel={`Espaço reservado para o badge da coleção ${collection.name}`}
          style={[styles.slot, { width: size, height: size }]}
        />
      ))}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  // Tracejado: o espaço existe, o badge ainda não.
  slot: {
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderStyle: 'dashed',
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
}));
