import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { getModelsByBrand } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { GenerationGrid } from '@/components/GenerationGrid';
import { Screen } from '@/components/Screen';
import { formatProgress, progressFor } from '@/progress/progress';
import { useCardexData } from '@/state/useCardexData';
import { tokens } from '@/theme/tokens';

export default function BrandScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog, captured, latestPhoto } = useCardexData();
  const brand = catalog.brands.find((b) => b.id === id);
  const groups = useMemo(
    () => (brand ? getModelsByBrand(catalog, brand.id).map((model) => ({ model, generations: model.generations })) : []),
    [catalog, brand],
  );

  if (!brand) {
    return (
      <Screen eyebrow="Marca" onBack={() => router.back()}>
        <AppText muted>Marca não encontrada.</AppText>
      </Screen>
    );
  }

  const progress = progressFor(
    groups.flatMap((g) => g.generations.map((gen) => gen.id)),
    captured,
  );

  return (
    <Screen eyebrow="Marca" title={brand.name} bleed onBack={() => router.back()}>
      <View style={styles.progress}>
        <AppText variant="label" uppercase muted>
          {`${formatProgress(progress)} gerações`}
        </AppText>
      </View>
      <GenerationGrid
        groups={groups}
        captured={captured}
        latestPhoto={latestPhoto}
        onPressGeneration={(generationId) => router.push({ pathname: '/card/[generationId]', params: { generationId } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { paddingHorizontal: tokens.space.lg },
});
