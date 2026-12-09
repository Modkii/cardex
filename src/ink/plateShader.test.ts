import { portfolioSway } from './plate';
import { LIVE_SKSL, PLATE_SKSL, hexToRgba, plateUniforms } from './plateShader';

const base = { time: 2, swaying: true, sway: portfolioSway(0.5), downscale: 2, color: '#8E8E93', origin: 16.5, texels: 3 };

describe('PLATE_SKSL', () => {
  test('desenha a chapa pronta: uma imagem, o balanço da água e uma cor por cima', () => {
    expect(PLATE_SKSL).toContain('uniform shader plate;');
    expect(PLATE_SKSL).toContain('float snoise(float3 v)');
    expect(PLATE_SKSL).toContain('u_time * 0.6');
    expect(PLATE_SKSL).toContain('half4 main(float2 p)');
  });

  test('a cor multiplica a da imagem: tinge a chapa branca dos fundos e deixa passar as cores dos cards', () => {
    expect(PLATE_SKSL).toContain('ink.rgb * half3(u_color.rgb)');
  });
});

describe('LIVE_SKSL', () => {
  test('a tinta ao vivo é a mesma chapa, com o mesmo balanço, mas a imagem só diz onde há tinta e a cor vem do tema', () => {
    expect(LIVE_SKSL).toContain('uniform shader plate;');
    expect(LIVE_SKSL).toContain('u_time * 0.6');
    expect(LIVE_SKSL).toContain('.a * half(u_color.a)');
    expect(LIVE_SKSL).toContain('half4(half3(u_color.rgb) * a, a)');
    expect(LIVE_SKSL).not.toContain('ink.rgb');
  });
});

describe('hexToRgba', () => {
  test('converte #RRGGBB para 0–1 com alfa 1', () => {
    expect(hexToRgba('#FFFFFF')).toEqual([1, 1, 1, 1]);
    expect(hexToRgba('#000000')).toEqual([0, 0, 0, 1]);
    const [r, g, b, a] = hexToRgba('#3D7BFF');
    expect(r).toBeCloseTo(0x3d / 255);
    expect(g).toBeCloseTo(0x7b / 255);
    expect(b).toBe(1);
    expect(a).toBe(1);
  });
});

describe('plateUniforms', () => {
  test('o balanço do portfólio (18 px, ruído a 1/700 px) chega encolhido junto com a tinta e com o canvas', () => {
    const u = plateUniforms(base);
    expect(u.u_sway).toEqual([(18 * 0.5) / 2, 2 / (700 * 0.5)]);
    expect(u.u_time).toBe(2);
  });

  test('o balanço de um card vem em pontos de tela e é levado para o canvas dele', () => {
    const u = plateUniforms({ ...base, sway: { amplitude: 4.2, scale: 1 / 120 }, downscale: 1 });
    expect(u.u_sway).toEqual([4.2, 1 / 120]);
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
