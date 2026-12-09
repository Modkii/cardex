import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { AuthError } from '@/data/AuthService';
import { authErrorMessage, useAuth } from '@/state/AuthContext';
import { themedStyles } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

type Mode = 'signIn' | 'signUp';

export default function LoginScreen() {
  const styles = useStyles();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const signingUp = mode === 'signUp';

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (signingUp) await signUp(email, password);
      else await signIn(email, password);
    } catch (e) {
      setError(authErrorMessage(e));
      // A conta já existe; falta só confirmar o e-mail. O próximo passo da pessoa é entrar.
      if (e instanceof AuthError && e.code === 'confirmation_required') setMode('signIn');
    } finally {
      setSubmitting(false);
    }
  }

  function toggleMode() {
    setMode(signingUp ? 'signIn' : 'signUp');
    setError(null);
  }

  return (
    <Screen eyebrow="Cardex" title={signingUp ? 'Criar conta' : 'Entrar'} scroll>
      <TextField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <TextField
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={signingUp ? 'new-password' : 'password'}
        textContentType={signingUp ? 'newPassword' : 'password'}
        onSubmitEditing={() => void submit()}
      />
      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <AppText variant="caption">{error}</AppText>
        </View>
      ) : null}
      <Button label={signingUp ? 'Criar conta' : 'Entrar'} onPress={() => void submit()} loading={submitting} />
      <Pressable onPress={toggleMode} accessibilityRole="link" style={styles.toggle}>
        <AppText variant="caption" muted>
          {signingUp ? 'Já tem conta? Entrar' : 'Não tem conta? Criar conta'}
        </AppText>
      </Pressable>
    </Screen>
  );
}

const useStyles = themedStyles((theme) => ({
  error: {
    padding: tokens.space.md,
    borderRadius: tokens.radii.sm,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  toggle: { alignSelf: 'flex-start', paddingVertical: tokens.space.xs },
}));
