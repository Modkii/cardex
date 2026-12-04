// Placeholder da Task 8; a Task 9 implementa o card.
import { useLocalSearchParams } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';

export default function CardScreen() {
  const { generationId } = useLocalSearchParams<{ generationId: string }>();
  return (
    <Screen eyebrow="Card" title={generationId ?? ''}>
      <AppText muted>Em breve.</AppText>
    </Screen>
  );
}
