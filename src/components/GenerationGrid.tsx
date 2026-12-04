import { useIsFocused } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions, type FlatListProps } from 'react-native';
import type { CarModel, Generation } from '../domain/types';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';
import { GenerationTile } from './GenerationTile';

export interface GenerationGroup {
  model: CarModel;
  generations: Generation[];
}

export interface GenerationGridProps {
  groups: GenerationGroup[];
  captured: Set<string>;
  /** Foto mais recente por geração capturada. */
  latestPhoto: Map<string, string>;
  onPressGeneration: (generationId: string) => void;
}

type Row =
  | { key: string; type: 'model'; model: CarModel }
  | { key: string; type: 'pair'; model: CarModel; generations: Generation[] };

const COLUMNS = 2;

type ViewableItemsInfo = Parameters<NonNullable<FlatListProps<Row>['onViewableItemsChanged']>>[0];

function toRows(groups: GenerationGroup[]): Row[] {
  const rows: Row[] = [];
  for (const { model, generations } of groups) {
    rows.push({ key: `model:${model.id}`, type: 'model', model });
    for (let i = 0; i < generations.length; i += COLUMNS) {
      rows.push({ key: `pair:${model.id}:${i}`, type: 'pair', model, generations: generations.slice(i, i + COLUMNS) });
    }
  }
  return rows;
}

/** Grade por modelo, 2 colunas; a tinta só anima nas linhas visíveis (onViewableItemsChanged). */
export function GenerationGrid({ groups, captured, latestPhoto, onPressGeneration }: GenerationGridProps) {
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - tokens.border * (COLUMNS - 1)) / COLUMNS);
  const rows = useMemo(() => toRows(groups), [groups]);
  const [visible, setVisible] = useState<Set<string>>(() => new Set());
  // Com outra tela por cima (card aberto), a grade continua montada: a tinta para.
  const focused = useIsFocused();

  const onViewableItemsChanged = useRef(({ viewableItems }: ViewableItemsInfo) => {
    const next = new Set<string>();
    for (const token of viewableItems) {
      if (token.item.type === 'pair') for (const g of token.item.generations) next.add(g.id);
    }
    setVisible(next);
  }).current;
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 30 }).current;

  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
      if (item.type === 'model') {
        return (
          <View style={styles.modelRow} testID={`grid-row-${item.key}`}>
            <AppText variant="lead">{item.model.name}</AppText>
          </View>
        );
      }
      return (
        <View style={styles.pairRow} testID={`grid-row-${item.key}`}>
          {item.generations.map((generation, index) => (
            <View key={generation.id} style={[styles.cell, index === 0 && styles.cellDivider]}>
              <GenerationTile
                generation={generation}
                captured={captured.has(generation.id)}
                photoUri={latestPhoto.get(generation.id) ?? null}
                animated={focused && visible.has(generation.id)}
                onPress={() => onPressGeneration(generation.id)}
                size={tile}
                showName={generation.name !== item.model.name}
              />
            </View>
          ))}
        </View>
      );
    },
    [captured, latestPhoto, visible, focused, onPressGeneration, tile],
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={renderItem}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={viewabilityConfig}
      contentContainerStyle={styles.content}
      testID="generation-grid"
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: tokens.space.xxl },
  modelRow: {
    paddingHorizontal: tokens.space.lg,
    paddingTop: tokens.space.xl,
    paddingBottom: tokens.space.sm,
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
  pairRow: { flexDirection: 'row', borderBottomWidth: tokens.border, borderBottomColor: tokens.colors.grid },
  cell: {},
  cellDivider: { borderRightWidth: tokens.border, borderRightColor: tokens.colors.grid },
});
