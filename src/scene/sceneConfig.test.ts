import { MAX_CHAIN, inkChain } from '../ink/inkChain';
import { SCENE_HEIGHT, SCENE_WIDTH, SKY, sceneLayout, skyLayout } from './sceneConfig';

describe('sceneLayout', () => {
  test('na largura do desenho a cena fica do tamanho do desenho', () => {
    expect(sceneLayout(390)).toEqual({ scale: 1, width: SCENE_WIDTH, height: SCENE_HEIGHT });
  });

  test('em telas mais estreitas ou mais largas a cena escala pela largura', () => {
    const small = sceneLayout(375);
    expect(small.width).toBe(375);
    expect(small.height).toBeCloseTo(317.31, 2);
    const large = sceneLayout(430);
    expect(large.scale).toBeCloseTo(1.1026, 4);
    expect(large.height).toBeCloseTo(363.85, 2);
  });

  test('largura ainda desconhecida não quebra', () => {
    expect(sceneLayout(0)).toEqual({ scale: 0, width: 0, height: 0 });
  });
});

describe('skyLayout', () => {
  test('o céu ocupa a largura da cena e a faixa acima do chão, e escala junto', () => {
    expect(skyLayout(390)).toEqual({ width: 390, height: SKY.height, inkScale: SKY.inkScale });
    const large = skyLayout(780);
    expect(large.width).toBe(780);
    expect(large.height).toBe(SKY.height * 2);
    expect(large.inkScale).toBeCloseTo(SKY.inkScale * 2);
  });

  test('o céu termina antes do fim da cena: embaixo fica o chão', () => {
    expect(SKY.height).toBeLessThan(SCENE_HEIGHT * 0.6);
    expect(SKY.fadeFrom).toBeGreaterThan(0);
    expect(SKY.fadeFrom).toBeLessThan(1);
    expect(SKY.topFade).toBeLessThan(SKY.fadeFrom);
  });

  test('a tinta do céu é a corrente do portfólio encolhida: a gota principal e poucas companheiras, dentro da caixa', () => {
    const sky = skyLayout(390);
    const chain = inkChain({ width: sky.width, height: sky.height, seed: SKY.seed, scale: sky.inkScale, heroAt: SKY.heroAt });
    expect(chain.length).toBeGreaterThanOrEqual(2);
    expect(chain.length).toBeLessThanOrEqual(MAX_CHAIN);
    const hero = chain[chain.length - 1];
    expect(hero?.settled).toBe(false);
    expect(hero?.x).toBeCloseTo(390 * 0.66);
    // A gota principal cabe inteira no céu, sem ser cortada pela borda de cima nem pelos lados.
    const radius = hero?.radius ?? 0;
    expect((hero?.y ?? 0) - radius).toBeGreaterThanOrEqual(0);
    expect((hero?.x ?? 0) + radius).toBeLessThanOrEqual(390);
    expect(hero?.y).toBeLessThan(sky.height / 2);
    for (const drop of chain) {
      expect(drop.x).toBeGreaterThan(0);
      expect(drop.x).toBeLessThan(390);
    }
  });
});
