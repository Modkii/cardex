import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { getGenerationRef } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RarityBadge } from '@/components/RarityBadge';
import { Screen } from '@/components/Screen';
import { formatDate } from '@/domain/format';
import { rarestSighting } from '@/progress/progress';
import { useAuth } from '@/state/AuthContext';
import { useCardexData } from '@/state/useCardexData';
import { tokens } from '@/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { catalog, sightings } = useCardexData();

  const rarest = rarestSighting(catalog, sightings);
  const rarestRef = rarest?.sighting.generationId ? getGenerationRef(catalog, rarest.sighting.generationId) : undefined;
  const outside = sightings.filter((s) => s.generationId === null);

  return (
    <Screen eyebrow="Cardex" title="Perfil" scroll>
      <AppText>{user?.email ?? ''}</AppText>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <AppText variant="label" uppercase muted>
            Total de capturas
          </AppText>
          <AppText variant="display">{String(sightings.length)}</AppText>
        </View>
        <View style={styles.stat}>
          <AppText variant="label" uppercase muted>
            Mais rara
          </AppText>
          {rarest && rarestRef ? (
            <View style={styles.rarest}>
              <AppText weight="medium">
                {`${rarestRef.brand.name} · ${rarestRef.model.name} · ${rarestRef.generation.name}`}
              </AppText>
              <RarityBadge rarity={rarest.rarity} />
            </View>
          ) : (
            <AppText variant="display" muted>
              —
            </AppText>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="label" uppercase muted>
          Fora do catálogo
        </AppText>
        {outside.length === 0 ? (
          <AppText variant="caption" muted>
            Nenhuma captura fora do catálogo.
          </AppText>
        ) : (
          outside.map((s) => (
            <View key={s.id} style={styles.row}>
              <Image
                source={{ uri: s.photoUri }}
                style={styles.thumb}
                contentFit="cover"
                accessibilityLabel={`Foto de ${s.customName ?? 'carro fora do catálogo'}`}
              />
              <View style={styles.rowText}>
                <AppText>{s.customName ?? ''}</AppText>
                <AppText variant="caption" muted>
                  {formatDate(s.takenAt)}
                </AppText>
              </View>
            </View>
          ))
        )}
      </View>

      <Button label="Sair" variant="outline" onPress={() => void signOut()} />

      {/* Temporário (Task 6): sai na Task 10. */}
      <Pressable onPress={() => router.push('/ink-lab')} accessibilityRole="link">
        <AppText variant="caption" muted>
          Laboratório de tinta
        </AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { borderTopWidth: tokens.border, borderTopColor: tokens.colors.grid },
  stat: {
    paddingVertical: tokens.space.md,
    gap: tokens.space.xs,
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
  rarest: { gap: tokens.space.sm, alignItems: 'flex-start' },
  section: { gap: tokens.space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    paddingVertical: tokens.space.sm,
    borderBottomWidth: tokens.border,
    borderBottomColor: tokens.colors.grid,
  },
  rowText: { flex: 1, gap: 2 },
  thumb: { width: 56, height: 56, borderWidth: tokens.border, borderColor: tokens.colors.grid, backgroundColor: tokens.colors.block },
});
