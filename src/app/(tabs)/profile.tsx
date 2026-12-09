import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { getGenerationRef } from '@/catalog/catalog';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Divider } from '@/components/Divider';
import { LevelAvatar } from '@/components/LevelAvatar';
import { LevelPanel } from '@/components/LevelPanel';
import { RarityBadge } from '@/components/RarityBadge';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Sheet, SheetAction } from '@/components/Sheet';
import { TextField } from '@/components/TextField';
import { MAX_NAME_LENGTH, displayName } from '@/data/AuthService';
import { photoSource } from '@/data/photoSource';
import { formatDate } from '@/domain/format';
import { borderName } from '@/progress/levelText';
import { rarestSighting } from '@/progress/progress';
import { authErrorMessage, useAuth } from '@/state/AuthContext';
import { useCardexData } from '@/state/useCardexData';
import { useLevel } from '@/state/useLevel';
import { useProfilePhoto } from '@/state/useProfilePhoto';
import { themedStyles, useThemeControl, type ThemeName } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

const REMOVED_LABEL = 'Removido do catálogo';
export const PROFILE_GALLERY_DENIED = 'Permita o acesso à galeria nos Ajustes para escolher a foto de perfil.';

const APPEARANCE: readonly { key: ThemeName; label: string }[] = [
  { key: 'dark', label: 'Escuro' },
  { key: 'light', label: 'Claro' },
];

export default function ProfileScreen() {
  const styles = useStyles();
  const { user, signOut, updateName } = useAuth();
  const { catalog, sightings, captured, loading, error } = useCardexData();
  const photo = useProfilePhoto();
  const appearance = useThemeControl();
  // Nível e borda saem das capturas (spec, seção 12); a tinta da borda só balança com o perfil à vista.
  const level = useLevel();
  const focused = useIsFocused();
  // O total é o mesmo número da tela inicial: versões capturadas. Foto repetida do mesmo carro e
  // captura fora do catálogo não somam (o Gabriel pediu os dois números iguais).
  // Sem nada carregado (carregando ou falhou), o total ainda não é conhecido.
  const totalUnknown = captured.size === 0 && (loading || error);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [editingPhoto, setEditingPhoto] = useState(false);
  const [picking, setPicking] = useState(false);
  const [galleryDenied, setGalleryDenied] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  async function leave() {
    setSignOutError(null);
    try {
      await signOut();
    } catch (e) {
      setSignOutError(authErrorMessage(e));
    }
  }

  function openNameSheet() {
    setNameDraft(user?.name ?? '');
    setNameError(null);
    setEditingName(true);
  }

  function closeNameSheet() {
    setEditingName(false);
    setNameError(null);
  }

  async function saveName() {
    if (savingName) return;
    setSavingName(true);
    setNameError(null);
    try {
      await updateName(nameDraft);
      setEditingName(false);
    } catch (e) {
      setNameError(authErrorMessage(e));
    } finally {
      setSavingName(false);
    }
  }

  function closePhotoSheet() {
    setEditingPhoto(false);
    setGalleryDenied(false);
  }

  async function choosePhoto() {
    if (picking) return;
    setPicking(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setGalleryDenied(true);
        return;
      }
      setGalleryDenied(false);
      // O recorte quadrado é o que cabe no círculo do perfil.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });
      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset) return;
      closePhotoSheet();
      await photo.save(asset.uri);
    } catch {
      // Seletor que falha não pode deixar o painel travado; o aviso de foto não salva cobre o resto.
    } finally {
      setPicking(false);
    }
  }

  async function removePhoto() {
    closePhotoSheet();
    await photo.remove();
  }

  const rarest = rarestSighting(catalog, sightings);
  const rarestRef = rarest?.sighting.generationId ? getGenerationRef(catalog, rarest.sighting.generationId) : undefined;
  // Fora do catálogo = digitadas à mão + as de versões que saíram do catálogo (não contam no progresso).
  const outside = sightings.filter((s) => s.generationId === null || getGenerationRef(catalog, s.generationId) === undefined);
  const hasPhoto = photo.uri !== null;
  const hasName = user?.name !== undefined && user.name !== '';

  return (
    <Screen eyebrow="Cardex" title="Perfil" scroll tabs>
      <View style={styles.account}>
        <View style={styles.accountText}>
          {/* O app chama a pessoa pelo nome; o e-mail fica embaixo, só para ela saber com qual conta entrou. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hasName ? 'Alterar nome' : 'Adicionar nome'}
            onPress={openNameSheet}
            hitSlop={8}
            style={({ pressed }) => [pressed && styles.dimmed]}
          >
            <AppText variant="lead" numberOfLines={1}>
              {hasName ? user.name : 'Adicionar nome'}
            </AppText>
          </Pressable>
          <AppText variant="caption" muted numberOfLines={1}>
            {user?.email ?? ''}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasPhoto ? 'Alterar foto de perfil' : 'Adicionar foto de perfil'}
          accessibilityState={{ busy: photo.busy }}
          accessibilityValue={level ? { text: `Borda ${borderName(level.border)}` } : undefined}
          onPress={() => setEditingPhoto(true)}
          hitSlop={8}
          style={({ pressed }) => [(pressed || photo.busy) && styles.dimmed]}
        >
          <LevelAvatar uri={photo.uri} name={displayName(user)} border={level?.border ?? null} animated={focused} />
        </Pressable>
      </View>
      {photo.error ? (
        <View style={styles.notice} accessibilityRole="alert">
          <AppText variant="caption">{photo.error}</AppText>
        </View>
      ) : null}

      <Divider />

      <LevelPanel summary={level} />

      <Divider />

      <View style={styles.block}>
        <AppText variant="label" uppercase muted>
          Total de capturas
        </AppText>
        <AppText variant="display" muted={totalUnknown}>
          {totalUnknown ? '—' : String(captured.size)}
        </AppText>
      </View>

      <Divider />

      <View style={styles.block}>
        <AppText variant="label" uppercase muted>
          Veículo mais raro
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

      <Divider />

      <View style={styles.block}>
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

      <Divider />

      {/* A escolha vale na hora, em todas as telas, e fica guardada no aparelho. */}
      <View style={styles.block}>
        <AppText variant="label" uppercase muted>
          Aparência
        </AppText>
        <Segmented options={APPEARANCE} value={appearance.name} onChange={appearance.setTheme} />
      </View>

      <Divider />

      {/* Sair fica sozinho no fim da página, longe do resto. */}
      <View style={styles.leave}>
        {signOutError ? (
          <View style={styles.notice} accessibilityRole="alert">
            <AppText variant="caption">{signOutError}</AppText>
          </View>
        ) : null}
        <Button label="Sair" variant="outline" onPress={() => void leave()} />
      </View>

      <Sheet visible={editingName} title="Seu nome" onClose={closeNameSheet}>
        <TextField
          label="Nome"
          value={nameDraft}
          onChangeText={setNameDraft}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          maxLength={MAX_NAME_LENGTH}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => void saveName()}
          error={nameError ?? undefined}
        />
        <Button label="Salvar" onPress={() => void saveName()} loading={savingName} disabled={savingName} />
      </Sheet>

      <Sheet visible={editingPhoto} title="Foto de perfil" onClose={closePhotoSheet}>
        <SheetAction
          title={hasPhoto ? 'Trocar foto' : 'Escolher foto'}
          detail="Uma foto da biblioteca do aparelho"
          onPress={() => void choosePhoto()}
          disabled={picking || photo.busy}
        />
        {hasPhoto ? (
          <SheetAction
            title="Remover foto"
            detail="O perfil volta ao avatar padrão"
            onPress={() => void removePhoto()}
            disabled={picking || photo.busy}
          />
        ) : null}
        {galleryDenied ? (
          <View style={styles.denied} accessibilityRole="alert">
            <AppText variant="caption">{PROFILE_GALLERY_DENIED}</AppText>
            <Button label="Abrir Ajustes" variant="outline" onPress={() => void Linking.openSettings()} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  account: { flexDirection: 'row', alignItems: 'center', gap: tokens.space.lg },
  accountText: { flex: 1, gap: tokens.space.xs },
  dimmed: { opacity: 0.6 },
  block: { gap: tokens.space.sm },
  rarest: { gap: tokens.space.sm, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space.md, paddingVertical: tokens.space.xs },
  rowText: { flex: 1, gap: 2 },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.block,
  },
  notice: {
    padding: tokens.space.md,
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  denied: { gap: tokens.space.md, paddingTop: tokens.space.sm },
  leave: { gap: tokens.space.md, paddingTop: tokens.space.xl },
}));
