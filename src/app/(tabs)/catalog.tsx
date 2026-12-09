import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { getBrands, getGenerationsForBrand, getGenerationsForCollection } from '@/catalog/catalog';
import { generationTitle, searchCatalog } from '@/catalog/search';
import { AppText } from '@/components/AppText';
import { CARD_GAP, CatalogCard, cardSize } from '@/components/CatalogCard';
import { RarityBadge } from '@/components/RarityBadge';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { TextField } from '@/components/TextField';
import type { Brand } from '@/domain/types';
import { InkBackdrop } from '@/ink/InkBackdrop';
import { INK_PLATES } from '@/ink/plates';
import { progressFor } from '@/progress/progress';
import { useCardexData } from '@/state/useCardexData';
import { themedStyles } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

type Section = 'brands' | 'collections' | 'search';

const SECTIONS: readonly { key: Section; label: string }[] = [
  { key: 'brands', label: 'Marcas' },
  { key: 'collections', label: 'Coleções' },
  { key: 'search', label: 'Busca' },
];

/** Aba Coleção: o catálogo por marca, por coleção ou pela busca (spec, seção 11). */
export default function CatalogScreen() {
  const router = useRouter();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { catalog, captured } = useCardexData();
  const [section, setSection] = useState<Section>('brands');
  const [query, setQuery] = useState('');
  const size = cardSize(width);

  const brands = useMemo(() => getBrands(catalog), [catalog]);
  const found = useMemo(() => searchCatalog(catalog, query), [catalog, query]);
  const searching = query.trim() !== '';

  const brandCard = (brand: Brand) => (
    <CatalogCard
      key={brand.id}
      title={brand.name}
      size={size}
      progress={progressFor(
        getGenerationsForBrand(catalog, brand.id).map((g) => g.id),
        captured,
      )}
      onPress={() => router.push({ pathname: '/brand/[id]', params: { id: brand.id } })}
    />
  );

  return (
    <Screen eyebrow="Cardex" title="Coleção" scroll tabs backdrop={<InkBackdrop plate={INK_PLATES.colecao} />}>
      <Segmented options={SECTIONS} value={section} onChange={setSection} />

      {section === 'brands' ? <View style={styles.grid}>{brands.map(brandCard)}</View> : null}

      {section === 'collections' ? (
        <View style={styles.grid}>
          {catalog.collections.map((collection) => (
            <CatalogCard
              key={collection.id}
              title={collection.name}
              size={size}
              progress={progressFor(
                getGenerationsForCollection(catalog, collection.id).map((g) => g.id),
                captured,
              )}
              onPress={() => router.push({ pathname: '/collection/[id]', params: { id: collection.id } })}
            />
          ))}
        </View>
      ) : null}

      {section === 'search' ? (
        <>
          <TextField
            label="Buscar"
            value={query}
            onChangeText={setQuery}
            placeholder="Carro, modelo ou marca"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {!searching ? (
            <AppText muted>Procure um carro pelo nome, pelo modelo ou pela marca.</AppText>
          ) : found.brands.length === 0 && found.generations.length === 0 ? (
            <View style={styles.empty}>
              <AppText>{`Nenhum resultado para "${query.trim()}".`}</AppText>
              <AppText variant="caption" muted>
                Confira a grafia ou procure só pela marca.
              </AppText>
            </View>
          ) : (
            <>
              {found.brands.length > 0 ? (
                <View style={styles.group}>
                  <AppText variant="label" uppercase muted>
                    Marcas
                  </AppText>
                  <View style={styles.grid}>{found.brands.map(brandCard)}</View>
                </View>
              ) : null}
              {found.generations.length > 0 ? (
                <View style={styles.group}>
                  <AppText variant="label" uppercase muted>
                    Carros
                  </AppText>
                  <View style={styles.results}>
                    {found.generations.map((ref) => (
                      <Pressable
                        key={ref.generation.id}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({ pathname: '/card/[generationId]', params: { generationId: ref.generation.id } })
                        }
                        style={({ pressed }) => [styles.result, pressed && styles.resultPressed]}
                      >
                        <View style={styles.resultText}>
                          <AppText weight="medium" numberOfLines={2}>
                            {generationTitle(ref)}
                          </AppText>
                          <AppText variant="caption" muted numberOfLines={1}>
                            {`${ref.brand.name} · ${ref.generation.years}`}
                          </AppText>
                        </View>
                        <RarityBadge rarity={ref.generation.rarity} muted={!captured.has(ref.generation.id)} />
                      </Pressable>
                    ))}
                  </View>
                  {found.totalGenerations > found.generations.length ? (
                    <AppText variant="caption" muted>
                      {`Mostrando ${found.generations.length} de ${found.totalGenerations} carros. Escreva mais para afinar a busca.`}
                    </AppText>
                  ) : null}
                </View>
              ) : null}
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: CARD_GAP },
  group: { gap: tokens.space.md },
  empty: { gap: tokens.space.xs },
  results: { gap: tokens.space.sm },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.md,
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  resultPressed: { backgroundColor: theme.colors.surfaceStrong },
  resultText: { flex: 1, gap: 2 },
}));
