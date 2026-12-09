import { INK_PLATES } from '../ink/plates';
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
    expect(skyLayout(390)).toEqual({ width: 390, height: SKY.height });
    const large = skyLayout(780);
    expect(large.width).toBe(780);
    expect(large.height).toBe(SKY.height * 2);
  });

  test('o céu termina antes do fim da cena: embaixo fica o chão', () => {
    expect(SKY.height).toBeLessThan(SCENE_HEIGHT * 0.6);
    expect(SKY.fadeFrom).toBeGreaterThan(0);
    expect(SKY.fadeFrom).toBeLessThan(1);
    expect(SKY.topFade).toBeLessThan(SKY.fadeFrom);
  });

  test('a chapa de tinta do céu foi feita para esta caixa, e a tinta dela é menor que a dos fundos', () => {
    expect(INK_PLATES.ceu.width).toBe(SCENE_WIDTH);
    expect(INK_PLATES.ceu.height).toBe(SKY.height);
    expect(INK_PLATES.ceu.scale).toBeLessThan(INK_PLATES.perfil.scale);
  });
});
