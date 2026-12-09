/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';

import { GROUND, GROUND_SKSL, groundUniforms, inkRgb } from './groundShader';

describe('groundUniforms', () => {
  test('relógio das gotas, tempo e medidas do chão', () => {
    const uniforms = groundUniforms(10.4, 1, 0.33, [0.5, 0.6, 0.7]);
    expect(uniforms.uClock).toBeCloseTo(10.4 / GROUND.period + 1, 9);
    expect(uniforms.uClock).toBeCloseTo(3, 9);
    expect(uniforms.uTime).toBe(10.4);
    expect(uniforms.uCenter).toEqual([195, 206]);
    expect(uniforms.uRadius).toBe(310);
    expect(uniforms.uSquash).toBe(0.24);
    expect(uniforms.uPixel).toBe(0.33);
    expect(uniforms.uInk).toEqual([0.5, 0.6, 0.7]);
  });

  test('o shader declara exatamente os uniforms que o app envia', () => {
    const declared = [...GROUND_SKSL.matchAll(/^uniform\s+\w+\s+(\w+);/gm)].map((m) => m[1]).sort();
    expect(declared).toEqual(Object.keys(groundUniforms(0, 0, 1, [1, 1, 1])).sort());
  });
});

describe('inkRgb', () => {
  test('cor do tema em hexadecimal vira r, g, b de 0 a 1', () => {
    expect(inkRgb('#FFFFFF')).toEqual([1, 1, 1]);
    expect(inkRgb('#000000')).toEqual([0, 0, 0]);
    const gray = inkRgb('#8E8E93');
    expect(gray[0]).toBeCloseTo(142 / 255);
    expect(gray[1]).toBeCloseTo(142 / 255);
    expect(gray[2]).toBeCloseTo(147 / 255);
  });

  test('aceita minúsculas e a forma curta', () => {
    expect(inkRgb('#fff')).toEqual([1, 1, 1]);
    expect(inkRgb('#1c1c1e')).toEqual(inkRgb('#1C1C1E'));
  });

  test('cor que não é hexadecimal vira branco, para a tinta não sumir', () => {
    expect(inkRgb('rgba(0,0,0,0.5)')).toEqual([1, 1, 1]);
    expect(inkRgb('')).toEqual([1, 1, 1]);
  });
});

describe('GROUND_SKSL', () => {
  test('não tem mais as estrelas do céu: o chão é só os anéis de tinta', () => {
    expect(GROUND_SKSL).not.toMatch(/star/i);
    expect(GROUND_SKSL).not.toMatch(/estrela/i);
  });

  test('o fundo é transparente e a tinta sai na cor do tema', () => {
    expect(GROUND_SKSL).toContain('half4(half3(uInk) * half(ink), half(ink))');
  });

  // O CanvasKit é o Skia em WebAssembly (dependência do próprio react-native-skia):
  // o mesmo compilador de SkSL do aparelho, então erro de sintaxe aparece aqui.
  test('compila no Skia', async () => {
    const entry = require.resolve('canvaskit-wasm/bin/full/canvaskit.js');
    const init = require(entry) as (options: { wasmBinary: Buffer }) => Promise<{
      RuntimeEffect: { Make: (sksl: string, onError: (message: string) => void) => unknown };
    }>;
    const canvasKit = await init({ wasmBinary: fs.readFileSync(path.join(path.dirname(entry), 'canvaskit.wasm')) });
    let message = '';
    const effect = canvasKit.RuntimeEffect.Make(GROUND_SKSL, (m) => {
      message = m;
    });
    expect(message).toBe('');
    expect(effect).not.toBeNull();
  }, 30000);
});
