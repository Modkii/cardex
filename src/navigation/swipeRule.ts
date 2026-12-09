/**
 * Deslizar o dedo para os lados troca de aba: para a esquerda abre a aba
 * seguinte da barra, para a direita a anterior. Aqui ficam as regras (quando
 * troca e como a página acompanha o dedo); o gesto é de `TabSwipe.tsx`. As
 * funções rodam também na thread de interface, junto com o dedo.
 */

/** As abas, na ordem da barra: o caminho de cada uma e o nome da rota dela. */
export const TAB_PATHS = ['/', '/catalog', '/profile'] as const;
export const TAB_NAMES = ['index', 'catalog', 'profile'] as const;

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
  'worklet';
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

/**
 * A troca de aba: a página segue o dedo e, ao soltar, sai de lado enquanto a
 * próxima entra pelo outro, começando rápida e pousando devagar. O mesmo
 * movimento vale para o toque na barra, e a pílula da barra desliza junto.
 */
export const FLOW = {
  /** Quanto a página acompanha o dedo quando há uma aba para onde ir. */
  follow: 0.6,
  /** Na ponta, sem aba vizinha, o máximo que a página cede, em fração da largura da tela. */
  edge: 0.07,
  /** Quanto a página sai e a próxima entra de lado, em fração da largura da tela. */
  shift: 0.22,
  /** A página que sai encolhe até este tamanho; a que entra cresce dele até o normal. */
  scale: 0.96,
  /** Depois de soltar, a página que sai ainda anda isto, em fração da largura, no sentido do dedo. */
  carry: 0.08,
  /** Duração da troca, em ms. */
  duration: 420,
  /** A curva da troca (cubic-bezier): sai rápida e pousa devagar. */
  easing: [0.22, 1, 0.36, 1] as const,
} as const;

/**
 * Onde a página fica com o dedo `translationX` pontos para o lado: segue o
 * dedo um pouco mais devagar que ele quando há aba para onde ir; na ponta,
 * cede cada vez menos, sem passar de `FLOW.edge` da largura.
 */
export function dragOffset(translationX: number, index: number, count: number, width: number): number {
  'worklet';
  if (!Number.isFinite(translationX) || !(width > 0) || translationX === 0) return 0;
  const direction = Math.sign(translationX);
  const target = index - direction;
  if (target >= 0 && target < count) return translationX * FLOW.follow;
  const limit = width * FLOW.edge;
  return direction * limit * (1 - Math.exp(-Math.abs(translationX) / (limit * 4)));
}

/** Com a página deslocada `offset` pontos, ela some um pouco e encolhe um pouco: até a metade da tela, 35% e 3,5%. */
export function dragLook(offset: number, width: number): { opacity: number; scale: number } {
  'worklet';
  const t = Number.isFinite(offset) && width > 0 ? Math.min(1, Math.abs(offset) / (width * 0.5)) : 0;
  return { opacity: 1 - 0.35 * t, scale: 1 - 0.035 * t };
}

/** Onde a pílula da barra fica durante o arrasto: da aba atual até a vizinha, conforme o dedo anda uma tela. */
export function dragPosition(translationX: number, index: number, count: number, width: number): number {
  'worklet';
  if (!Number.isFinite(translationX) || !(width > 0)) return index;
  const position = index - translationX / width;
  const lo = Math.max(0, index - 1);
  const hi = Math.min(count - 1, index + 1);
  return Math.min(hi, Math.max(lo, position));
}
