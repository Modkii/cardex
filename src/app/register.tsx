import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RarityBadge } from '@/components/RarityBadge';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { GALLERY_DENIED } from '@/capture/useCapture';
import { searchGenerations } from '@/catalog/catalog';
import type { GenerationRef, Sighting } from '@/domain/types';
import { captureGain } from '@/progress/level';
import { captureNotice } from '@/progress/levelText';
import { useSightings } from '@/state/SightingsContext';
import { useCardexData } from '@/state/useCardexData';
import { themedStyles } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

export default function RegisterScreen() {
  const router = useRouter();
  const styles = useStyles();
  const params = useLocalSearchParams<{ photoUri?: string; source?: string }>();
  const photoUri = params.photoUri ?? '';
  const source: Sighting['source'] = params.source === 'camera' ? 'camera' : 'gallery';
  const { catalog, captured, loading, error: loadError } = useCardexData();
  const { add } = useSightings();

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<GenerationRef | null>(null);
  const [custom, setCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [picking, setPicking] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);

  const results = query.trim() ? searchGenerations(catalog, query) : [];
  const canSubmit = custom || selected !== null;

  /** Nova busca desfaz a escolha: o carro escolhido pode nem estar mais na lista. */
  function changeQuery(text: string) {
    setQuery(text);
    setSelected(null);
  }

  /**
   * Outra foto: da câmera, volta para a câmera (que traz de volta para cá); da
   * galeria, abre a galeria de novo e troca a foto aqui mesmo. O carro
   * escolhido continua escolhido.
   */
  async function retake() {
    if (source === 'camera') {
      router.replace('/camera');
      return;
    }
    if (picking) return;
    setPicking(true);
    setPhotoMessage(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoMessage(GALLERY_DENIED);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      const asset = result.canceled ? undefined : result.assets[0];
      if (asset) router.setParams({ photoUri: asset.uri });
    } catch {
      setPhotoMessage('Não foi possível abrir a galeria. Tente de novo.');
    } finally {
      setPicking(false);
    }
  }

  /** Sai sem salvar nada e volta para a tela Cardex. */
  function leave() {
    router.dismissTo('/');
  }

  async function save() {
    if (savingRef.current) return;
    const name = customName.trim();
    if (custom && name === '') {
      setError('Digite o nome do carro.');
      return;
    }
    if (!custom && selected === null) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const generationId = custom ? null : (selected?.generation.id ?? null);
      // O aviso de XP do card é calculado antes de salvar, com as capturas de antes (spec, 12.4).
      // Sem as capturas carregadas, a conta anunciaria nível e borda errados: o card abre sem aviso.
      const gain = generationId !== null && !loading && !loadError ? captureGain(catalog, captured, generationId) : null;
      await add({
        generationId,
        customName: custom ? name : null,
        sourcePhotoUri: photoUri,
        takenAt: new Date().toISOString(),
        source,
        lat: null,
        lng: null,
      });
      if (generationId === null) router.replace('/(tabs)/profile');
      else
        router.replace({
          pathname: '/card/[generationId]',
          params: gain ? { generationId, notice: captureNotice(gain) } : { generationId },
        });
    } catch {
      setError('Não foi possível salvar a captura. Verifique a conexão e tente de novo.');
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Screen eyebrow="Nova captura" title={custom ? 'Fora do catálogo' : 'Qual carro é esse?'} scroll>
      {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" accessibilityLabel="Foto do carro" /> : null}

      <View style={styles.photoActions}>
        <View style={styles.photoAction}>
          <Button
            label={source === 'camera' ? 'Retirar a foto' : 'Trocar a foto'}
            variant="outline"
            onPress={() => void retake()}
            disabled={picking || saving}
            loading={picking}
          />
        </View>
        <View style={styles.photoAction}>
          <Button label="Voltar ao menu" variant="outline" onPress={leave} disabled={saving} />
        </View>
      </View>
      {photoMessage ? (
        <View style={styles.error} accessibilityRole="alert">
          <AppText variant="caption">{photoMessage}</AppText>
        </View>
      ) : null}

      {custom ? (
        <>
          <TextField label="Nome do carro" value={customName} onChangeText={setCustomName} autoCapitalize="sentences" />
          <Pressable onPress={() => { setCustom(false); setError(null); }} accessibilityRole="link" style={styles.toggle}>
            <AppText variant="caption" muted>
              Voltar para a lista
            </AppText>
          </Pressable>
        </>
      ) : (
        <>
          <TextField label="Buscar no catálogo" value={query} onChangeText={changeQuery} placeholder="Marca, modelo ou versão" />
          <View style={styles.results}>
            {results.map((ref) => {
              const isSelected = selected?.generation.id === ref.generation.id;
              return (
                <Pressable
                  key={ref.generation.id}
                  onPress={() => setSelected(ref)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={[styles.row, isSelected && styles.rowSelected]}
                >
                  <AppText style={styles.rowText}>{`${ref.brand.name} · ${ref.model.name} · ${ref.generation.name}`}</AppText>
                  <RarityBadge rarity={ref.generation.rarity} />
                </Pressable>
              );
            })}
            {query.trim() && results.length === 0 ? (
              <AppText variant="caption" muted>
                Nenhum carro encontrado.
              </AppText>
            ) : null}
          </View>
          <Pressable onPress={() => { setCustom(true); setSelected(null); setError(null); }} accessibilityRole="link" style={styles.toggle}>
            <AppText variant="caption" muted>
              Não está na lista
            </AppText>
          </Pressable>
        </>
      )}

      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <AppText variant="caption">{error}</AppText>
        </View>
      ) : null}
      <Button label="Registrar" onPress={() => void save()} disabled={!canSubmit} loading={saving} />
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  photo: {
    height: 240,
    borderRadius: tokens.radii.lg,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.block,
  },
  photoActions: { flexDirection: 'row', gap: tokens.space.sm },
  photoAction: { flex: 1 },
  results: { gap: tokens.space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space.md,
    paddingVertical: tokens.space.md,
    paddingHorizontal: tokens.space.lg,
    borderRadius: tokens.radii.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  rowSelected: { borderColor: theme.colors.text, backgroundColor: theme.colors.surfaceStrong },
  rowText: { flex: 1 },
  toggle: { alignSelf: 'flex-start', paddingVertical: tokens.space.xs },
  error: {
    padding: tokens.space.md,
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
}));
