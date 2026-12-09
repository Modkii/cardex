/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';

import { GROUND, GROUND_SKSL, groundUniforms } from './groundShader';

describe('groundUniforms', () => {
  test('relógio das gotas, tempo e medidas do chão', () => {
    const uniforms = groundUniforms(10.4, 1, 0.33);
    expect(uniforms.uClock).toBeCloseTo(10.4 / GROUND.period + 1, 9);
    expect(uniforms.uClock).toBeCloseTo(3, 9);
    expect(uniforms.uTime).toBe(10.4);
    expect(uniforms.uCenter).toEqual([195, 206]);
    expect(uniforms.uRadius).toBe(310);
    expect(uniforms.uSquash).toBe(0.24);
    expect(uniforms.uPixel).toBe(0.33);
  });

  test('o shader declara exatamente os uniforms que o app envia', () => {
    const declared = [...GROUND_SKSL.matchAll(/^uniform\s+\w+\s+(\w+);/gm)].map((m) => m[1]).sort();
    expect(declared).toEqual(Object.keys(groundUniforms(0, 0, 1)).sort());
  });
});

describe('GROUND_SKSL', () => {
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
