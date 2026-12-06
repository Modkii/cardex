import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getGenerationRef } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RarityBadge } from '@/components/RarityBadge';
import { Screen } from '@/components/Screen';
import { photoSource } from '@/data/photoSource';
import { useServices } from '@/data/services';
import { formatDate } from '@/domain/format';
import { rarestSighting } from '@/progress/progress';
import { authErrorMessage, useAuth } from '@/state/AuthContext';
import { useCardexData } from '@/state/useCardexData';
import { tokens } from '@/theme/tokens';

const REMOVED_LABEL = 'Removido do catálogo';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { storage } = useServices();
  const { catalog, sightings, loading, error } = useCardexData();
  // Sem nada carregado (carregando ou falhou), o total ainda não é conhecido.
  const totalUnknown = sightings.length === 0 && (loading || error);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  async function leave() {
    setSignOutError(null);
    try {
      await signOut();
    } catch (e) {
      setSignOutError(authErrorMessage(e));
    }
  }

  const rarest = rarestSighting(catalog, sightings);
  const rarestRef = rarest?.sighting.generationId ? getGenerationRef(catalog, rarest.sighting.generationId) : undefined;
  // Fora do catálogo = digitadas à mão + as de gerações que saíram do catálogo (não contam no progresso).
  const outside = sightings.filter((s) => s.generationId === null || getGenerationRef(catalog, s.generationId) === undefined);

  return (
    <Screen eyebrow="Cardex" title="Perfil" scroll>
      <View style={styles.account}>
        <AppText>{user?.email ?? ''}</AppText>
        <AppText variant="caption" muted>
          {storage === 'cloud' ? 'Capturas salvas na nuvem' : 'Capturas salvas só neste aparelho'}
        </AppText>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <AppText variant="label" uppercase muted>
            Total de capturas
          </AppText>
          <AppText variant="display" muted={totalUnknown}>
            {totalUnknown ? '—' : String(sightings.length)}
          </AppText>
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
                source={photoSource(s.photoUri)}
                style={styles.thumb}
                contentFit="cover"
                accessibilityLabel={`Foto de ${s.customName ?? REMOVED_LABEL}`}
              />
              <View style={styles.rowText}>
                <AppText muted={s.customName === null}>{s.customName ?? REMOVED_LABEL}</AppText>
                <AppText variant="caption" muted>
                  {formatDate(s.takenAt)}
                </AppText>
              </View>
            </View>
          ))
        )}
      </View>

      {signOutError ? (
        <View style={styles.error} accessibilityRole="alert">
          <AppText variant="caption">{signOutError}</AppText>
        </View>
      ) : null}
      <Button label="Sair" variant="outline" onPress={() => void leave()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  account: { gap: tokens.space.xs },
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
  error: { borderWidth: tokens.border, borderColor: tokens.colors.line, padding: tokens.space.sm },
  thumb: { width: 56, height: 56, borderWidth: tokens.border, borderColor: tokens.colors.grid, backgroundColor: tokens.colors.block },
});
