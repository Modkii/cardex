import { SCENE_HEIGHT, SCENE_WIDTH, sceneLayout } from './sceneConfig';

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
