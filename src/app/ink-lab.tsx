// Tela temporária da Task 6: as 6 raridades lado a lado para conferir a tinta no aparelho. Removida na Task 10.
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { RarityBadge } from '@/components/RarityBadge';
import { RARITY_ORDER, rarityMeta } from '@/domain/rarity';
import { Suminagashi } from '@/ink/Suminagashi';
import { tokens } from '@/theme/tokens';

export default function InkLabScreen() {
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - tokens.space.lg * 2 - tokens.border) / 2);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="label" muted uppercase>
          Laboratório de tinta
        </AppText>
        <AppText variant="title" weight="bold">
          Seis raridades
        </AppText>
        <View style={styles.grid}>
          {RARITY_ORDER.map((rarity, i) => (
            <View key={rarity} style={[styles.cell, { width: tile }, i % 2 === 0 && styles.cellLeft]}>
              <Suminagashi rarity={rarity} width={tile - tokens.border * 2} height={tile - tokens.border * 2} animated seed={i + 1} />
              <View style={styles.caption}>
                <RarityBadge rarity={rarity} />
                <AppText variant="caption" muted>
                  {rarityMeta(rarity).intensity.toFixed(2)}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.colors.bg },
  content: { padding: tokens.space.lg, gap: tokens.space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: tokens.border, borderColor: tokens.colors.grid },
  cell: {
    borderBottomWidth: tokens.border,
    borderRightWidth: tokens.border,
    borderColor: tokens.colors.grid,
  },
  cellLeft: { borderLeftWidth: tokens.border },
  caption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: tokens.space.sm,
    borderTopWidth: tokens.border,
    borderColor: tokens.colors.grid,
  },
});
