import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { getBrands, getGenerationsForBrand, getGenerationsForCollection } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ProgressRow } from '@/components/ProgressRow';
import { Screen } from '@/components/Screen';
import { formatProgress, progressFor } from '@/progress/progress';
import { DotScene } from '@/scene/DotScene';
import { useCardexData } from '@/state/useCardexData';
import { tokens } from '@/theme/tokens';

type Tab = 'brands' | 'collections';

const TABS: readonly [Tab, string][] = [
  ['brands', 'Marcas'],
  ['collections', 'Coleções'],
];

export default function CardexScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { catalog, captured, loading, error, reload } = useCardexData();
  const [tab, setTab] = useState<Tab>('brands');

  const allIds = useMemo(() => catalog.models.flatMap((m) => m.generations.map((g) => g.id)), [catalog]);
  const overall = progressFor(allIds, captured);
  // Sem nada carregado, "0 / N" seria mentira: ou ainda está carregando, ou a carga falhou.
  const nothingLoaded = captured.size === 0;
  const title = nothingLoaded && loading ? 'Carregando…' : nothingLoaded && error ? '—' : formatProgress(overall);

  return (
    <Screen
      eyebrow="Cardex · versões capturadas"
      title={title}
      scroll
      bleed
      top={
        <>
          {/* Cena de pontos: um toque troca o veículo (spec, seção 10). */}
          <DotScene width={width} />
          <View style={styles.hero}>
            <AppText variant="title" weight="regular" muted style={styles.headline}>
              Cada <Text style={styles.headlineWord}>carro</Text> que você vê na rua vira um card.
            </AppText>
            <Button label="Capturar" onPress={() => router.push('/capture')} />
          </View>
        </>
      }
    >
      {error ? (
        <View style={styles.loadError} accessibilityRole="alert">
          <AppText variant="caption">Não foi possível carregar suas capturas. Verifique a conexão.</AppText>
          <Button label="Tentar de novo" variant="outline" onPress={() => void reload()} loading={loading} />
        </View>
      ) : null}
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
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space.md,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.xl,
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
  // A frase da referência: mono, cinza, com uma palavra em branco.
  headline: { flex: 1, fontSize: 22, lineHeight: 28, letterSpacing: -0.6 },
  headlineWord: { color: tokens.colors.text },
  loadError: {
    gap: tokens.space.sm,
    padding: tokens.space.lg,
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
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
