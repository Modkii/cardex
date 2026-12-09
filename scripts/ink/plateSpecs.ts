import type { PlateSpec } from './buildPlate';

/**
 * As chapas do app. Todas para 390 pontos de largura (o app ajusta à tela),
 * com a densidade padrão do portfólio e dois gestos depois de a página abrir.
 * A semente só escolhe a composição (a corrente de gotas e o trecho da água):
 * as três foram escolhidas olhando o desenho de 24 sementes.
 */
const BASE = { width: 390, density: 36, dot: 1.3, gestures: 2 };

export const PLATE_SPECS: PlateSpec[] = [
  // Fundos de tela inteira: altos o bastante para qualquer celular.
  { ...BASE, id: 'perfil', height: 960, seed: 15, scale: 0.45, heroAt: 0.28 },
  { ...BASE, id: 'colecao', height: 960, seed: 21, scale: 0.45, heroAt: 0.28 },
  // O céu da vitrine da tela Cardex: uma faixa baixa, com a tinta menor.
  { ...BASE, id: 'ceu', height: 176, seed: 1, scale: 0.36, heroAt: 0.48 },
];
