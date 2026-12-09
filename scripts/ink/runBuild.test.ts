import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { PlateSpec } from './buildPlate';
import { runInkBuild } from './runBuild';

const small = { width: 120, height: 120, scale: 0.5, heroAt: 0.4, density: 2, dot: 1.3, gestures: 0 };
const specs: PlateSpec[] = [
  { ...small, id: 'perfil', seed: 1 },
  { ...small, id: 'ceu', seed: 2 },
];

describe('runInkBuild', () => {
  let out: string;
  let log: string[];

  beforeEach(() => {
    out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cardex-ink-')), 'plates');
    log = [];
  });
  afterEach(() => fs.rmSync(path.dirname(out), { recursive: true, force: true }));

  test('grava uma chapa por pedido e o index que o app importa', () => {
    expect(runInkBuild(out, (line) => log.push(line), specs)).toBe(0);
    expect(fs.readdirSync(out).sort()).toEqual(['ceu.json', 'index.ts', 'perfil.json']);

    const plate = JSON.parse(fs.readFileSync(path.join(out, 'perfil.json'), 'utf8'));
    expect(plate).toMatchObject({ id: 'perfil', width: 120, height: 120, scale: 0.5, dot: 1.3 });
    expect(plate.dots).toHaveLength(plate.count * 2);

    const index = fs.readFileSync(path.join(out, 'index.ts'), 'utf8');
    expect(index).toContain('npm run ink:build');
    expect(index).toContain("import ceu from './ceu.json';");
    expect(index).toContain("import perfil from './perfil.json';");
    expect(index).toContain('export const INK_PLATES = { ceu, perfil } satisfies Record<string, InkPlate>;');
    expect(log.join('\n')).toMatch(/perfil: \d+ pontos/);
    expect(log.join('\n')).toMatch(/ceu: \d+ pontos/);
  });

  test('uma chapa que saiu da lista some da pasta, para o index não ficar com sobra', () => {
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'antiga.json'), '{}');
    expect(runInkBuild(out, (line) => log.push(line), specs)).toBe(0);
    expect(fs.readdirSync(out).sort()).toEqual(['ceu.json', 'index.ts', 'perfil.json']);
  });
});
