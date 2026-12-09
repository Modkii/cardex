import { PLATE_SKSL, plateUniforms } from './plateShader';

const base = { time: 2, swaying: true, scale: 0.5, downscale: 2, color: '#8E8E93', origin: 16.5, texels: 3 };

describe('PLATE_SKSL', () => {
  test('desenha a chapa pronta: uma imagem, o balanço do portfólio e a cor do tema', () => {
    expect(PLATE_SKSL).toContain('uniform shader plate;');
    expect(PLATE_SKSL).toContain('float snoise(float3 v)');
    expect(PLATE_SKSL).toContain('u_time * 0.6');
    expect(PLATE_SKSL).toContain('half4 main(float2 p)');
  });
});

describe('plateUniforms', () => {
  test('o balanço é o do portfólio (18 px, ruído a 1/700 px), encolhido junto com a tinta e com o canvas', () => {
    const u = plateUniforms(base);
    expect(u.u_sway).toEqual([(18 * 0.5) / 2, 2 / (700 * 0.5)]);
    expect(u.u_time).toBe(2);
  });

  test('sem movimento não há balanço, e o tempo que não é número vira zero', () => {
    expect(plateUniforms({ ...base, swaying: false }).u_sway).toEqual([0, 2 / (700 * 0.5)]);
    expect(plateUniforms({ ...base, time: Number.POSITIVE_INFINITY }).u_time).toBe(0);
  });

  test('leva a cor do tema e onde a caixa fica dentro da imagem', () => {
    const u = plateUniforms(base);
    expect(u.u_color).toEqual([0x8e / 255, 0x8e / 255, 0x93 / 255, 1]);
    expect(u.u_origin).toBe(16.5);
    expect(u.u_texels).toBe(3);
  });
});
