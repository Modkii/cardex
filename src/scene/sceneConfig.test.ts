import { PLACEMENT, SCENE_CROP_TOP, SCENE_HEIGHT, SCENE_WIDTH, sceneLayout, sceneWindow } from './sceneConfig';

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

describe('sceneWindow: a parte da cena que aparece na tela Cardex', () => {
  test('corta o céu vazio de cima (44 de 330), para a tela caber sem rolar', () => {
    expect(SCENE_CROP_TOP).toBe(44);
    expect(sceneWindow(390)).toEqual({ cropTop: 44, height: 286 });
    // iPhone de 428 pontos (o do Gabriel): a cena escala pela largura, o corte também.
    const large = sceneWindow(428);
    expect(large.cropTop).toBeCloseTo(48.3, 1);
    expect(large.height).toBeCloseTo(313.9, 1);
    expect(sceneWindow(0)).toEqual({ cropTop: 0, height: 0 });
  });

  test('o corte nunca pega o carro: o mais alto começa abaixo dele', () => {
    expect(SCENE_CROP_TOP).toBeLessThan(PLACEMENT.baseY - PLACEMENT.maxHeight);
  });
});
