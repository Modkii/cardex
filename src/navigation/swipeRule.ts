/**
 * Deslizar o dedo para os lados troca de aba: para a esquerda abre a aba
 * seguinte da barra, para a direita a anterior. Aqui fica só a regra; o gesto
 * é de `TabSwipe.tsx`.
 */

/** As abas, na ordem da barra. */
export const TAB_PATHS = ['/', '/catalog', '/profile'] as const;

export const SWIPE = {
  /** Quanto o dedo anda para o lado, em pontos, até o gesto valer. */
  activate: 20,
  /** Se antes disso ele andar tanto para cima ou para baixo, é rolagem, não troca de aba. */
  fail: 14,
  /** Caminho mínimo de um arrasto lento para trocar de aba. */
  distance: 56,
  /** Um peteleco a esta velocidade (pontos por segundo) troca mesmo com menos caminho. */
  velocity: 600,
} as const;

/** Em que aba a rota está; -1 fora das abas. */
export function tabIndex(pathname: string): number {
  return (TAB_PATHS as readonly string[]).indexOf(pathname);
}

/** A aba em que o app fica depois de um arrasto que andou `translationX` e terminou a `velocityX`. */
export function swipeTarget(index: number, count: number, translationX: number, velocityX: number): number {
  if (index < 0 || index >= count || !Number.isFinite(translationX)) return index;
  const direction = Math.sign(translationX);
  if (direction === 0) return index;
  const far = Math.abs(translationX) >= SWIPE.distance;
  const flicked =
    Number.isFinite(velocityX) && velocityX * direction >= SWIPE.velocity && Math.abs(translationX) >= SWIPE.activate;
  if (!far && !flicked) return index;
  // O dedo indo para a esquerda traz a aba da direita.
  return Math.min(count - 1, Math.max(0, index - direction));
}
