import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { getGenerationRef, getGenerationsForCollection } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { GenerationGrid, type GenerationGroup } from '@/components/GenerationGrid';
import { Screen } from '@/components/Screen';
import { formatProgress, progressFor } from '@/progress/progress';
import { useCardexData } from '@/state/useCardexData';
import { tokens } from '@/theme/tokens';

export default function CollectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog, captured, latestPhoto } = useCardexData();
  const collection = catalog.collections.find((c) => c.id === id);

  // Agrupa por modelo, na ordem em que as gerações aparecem na coleção.
  const groups = useMemo<GenerationGroup[]>(() => {
    if (!collection) return [];
    const byModel = new Map<string, GenerationGroup>();
    for (const generation of getGenerationsForCollection(catalog, collection.id)) {
      const ref = getGenerationRef(catalog, generation.id);
      if (!ref) continue;
      const group = byModel.get(ref.model.id) ?? { model: ref.model, generations: [] };
      group.generations.push(generation);
      byModel.set(ref.model.id, group);
    }
    return [...byModel.values()];
  }, [catalog, collection]);

  if (!collection) {
    return (
      <Screen eyebrow="Coleção" onBack={() => router.back()}>
        <AppText muted>Coleção não encontrada.</AppText>
      </Screen>
    );
  }

  const progress = progressFor(
    groups.flatMap((g) => g.generations.map((gen) => gen.id)),
    captured,
  );

  return (
    <Screen eyebrow="Coleção" title={collection.name} bleed onBack={() => router.back()}>
      <View style={styles.progress}>
        <AppText variant="label" uppercase muted>
          {`${formatProgress(progress)} gerações`}
        </AppText>
      </View>
      {groups.length === 0 ? (
        <View style={styles.progress}>
          <AppText muted>Esta coleção ainda não tem carros.</AppText>
        </View>
      ) : (
        <GenerationGrid
          groups={groups}
          captured={captured}
          latestPhoto={latestPhoto}
          onPressGeneration={(generationId) => router.push({ pathname: '/card/[generationId]', params: { generationId } })}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { paddingHorizontal: tokens.space.lg },
});
