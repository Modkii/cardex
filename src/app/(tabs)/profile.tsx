// Placeholder da Task 7; a Task 9 implementa o perfil.
import { Link } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/state/AuthContext';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  return (
    <Screen eyebrow="Cardex" title="Perfil">
      <AppText>{user?.email ?? ''}</AppText>
      <Button label="Sair" variant="outline" onPress={() => void signOut()} />
      {/* Temporário (Task 6): some na Task 10. */}
      <Link href="/ink-lab">
        <AppText variant="caption" muted>
          Laboratório de tinta
        </AppText>
      </Link>
    </Screen>
  );
}
