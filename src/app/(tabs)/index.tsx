import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { getBrands, getGenerationsForBrand, getGenerationsForCollection } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { ProgressRow } from '@/components/ProgressRow';
import { Screen } from '@/components/Screen';
import { formatProgress, progressFor } from '@/progress/progress';
import { useCardexData } from '@/state/useCardexData';
import { tokens } from '@/theme/tokens';

type Tab = 'brands' | 'collections';

const TABS: readonly [Tab, string][] = [
  ['brands', 'Marcas'],
  ['collections', 'Coleções'],
];

export default function CardexScreen() {
  const router = useRouter();
  const { catalog, captured } = useCardexData();
  const [tab, setTab] = useState<Tab>('brands');

  const allIds = useMemo(() => catalog.models.flatMap((m) => m.generations.map((g) => g.id)), [catalog]);
  const overall = progressFor(allIds, captured);

  return (
    <Screen eyebrow="Cardex · gerações capturadas" title={formatProgress(overall)} scroll bleed>
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map(([key, label]) => {
          const active = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.tab, active && styles.tabActive]}
            >
              <AppText variant="caption" weight="medium" muted={!active}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View>
        {tab === 'brands'
          ? getBrands(catalog).map((brand) => (
              <ProgressRow
                key={brand.id}
                title={brand.name}
                progress={progressFor(
                  getGenerationsForBrand(catalog, brand.id).map((g) => g.id),
                  captured,
                )}
                onPress={() => router.push({ pathname: '/brand/[id]', params: { id: brand.id } })}
              />
            ))
          : catalog.collections.map((collection) => (
              <ProgressRow
                key={collection.id}
                title={collection.name}
                progress={progressFor(
                  getGenerationsForCollection(catalog, collection.id).map((g) => g.id),
                  captured,
                )}
                onPress={() => router.push({ pathname: '/collection/[id]', params: { id: collection.id } })}
              />
            ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: tokens.space.md,
    marginBottom: -tokens.border,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: tokens.colors.line },
});
