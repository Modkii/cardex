import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { decodePng, encodePng } from '../scene/png';

import { MAX_HEIGHT, MAX_WIDTH, runLogosBuild } from './runBuild';

/** Logotipo de mentira: um retângulo preto no meio de uma imagem transparente, com um traço embaixo. */
function logoPng(width = 600, height = 400): Buffer {
  const data = new Uint8Array(width * height * 4);
  for (let y = 100; y < 200; y++) for (let x = 100; x < 500; x++) data.set([0, 0, 0, 255], (y * width + x) * 4);
  for (let y = 300; y < 320; y++) for (let x = 100; x < 500; x++) data.set([0, 0, 0, 255], (y * width + x) * 4);
  return encodePng({ width, height, data });
}

describe('runLogosBuild', () => {
  let root: string;
  let sources: string;
  let assets: string;
  let index: string;
  let log: string[];
  const brands = ['ferrari', 'mercedes-amg', 'porsche'];
  const run = () => runLogosBuild({ sourceDir: sources, assetsDir: assets, indexFile: index, brandIds: brands, log: (line) => log.push(line) });
  const assetFiles = () => (fs.existsSync(assets) ? fs.readdirSync(assets).sort() : []);

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'cardex-logos-'));
    sources = path.join(root, 'fontes');
    assets = path.join(root, 'assets', 'logos');
    index = path.join(root, 'src', 'brandLogos.ts');
    fs.mkdirSync(sources);
    log = [];
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  test('grava um logotipo cinza recortado por marca, mais o index com a proporção de cada um', () => {
    fs.writeFileSync(path.join(sources, 'ferrari.png'), logoPng());
    fs.writeFileSync(path.join(sources, 'porsche.png'), logoPng());
    expect(run()).toBe(0);
    expect(assetFiles()).toEqual(['ferrari.png', 'porsche.png']);

    const ferrari = decodePng(fs.readFileSync(path.join(assets, 'ferrari.png')));
    expect(ferrari.width).toBeLessThanOrEqual(MAX_WIDTH);
    expect(ferrari.height).toBeLessThanOrEqual(MAX_HEIGHT);
    // A sobra transparente em volta saiu: o desenho (400 × 220) vai quase de ponta a ponta.
    expect(ferrari.width / ferrari.height).toBeCloseTo(400 / 220, 1);

    const source = fs.readFileSync(index, 'utf8');
    expect(source).toContain("ferrari: { source: require('../assets/logos/ferrari.png'), aspect: 1.82 }");
    expect(source).toContain("porsche: { source: require('../assets/logos/porsche.png'), aspect: 1.82 }");
    expect(source).not.toContain('mercedes-amg');
    expect(log.join('\n')).toContain('Sem logotipo ainda: mercedes-amg');
  });

  test('a Mercedes-AMG fica só com o símbolo de cima (o arquivo traz o nome Mercedes-Benz embaixo)', () => {
    fs.writeFileSync(path.join(sources, 'mercedes-amg.png'), logoPng());
    expect(run()).toBe(0);
    const star = decodePng(fs.readFileSync(path.join(assets, 'mercedes-amg.png')));
    expect(star.width / star.height).toBeCloseTo(400 / 100, 1);
  });

  test('arquivo com nome que não é de uma marca: avisa e não grava nada', () => {
    fs.writeFileSync(path.join(sources, 'ferrari.png'), logoPng());
    fs.writeFileSync(path.join(sources, 'bmw-logo-2020.png'), logoPng());
    expect(run()).toBe(1);
    expect(log.join('\n')).toContain('bmw-logo-2020.png: não é uma marca do catálogo');
    expect(assetFiles()).toEqual([]);
    expect(fs.existsSync(index)).toBe(false);
  });

  test('arquivo que não é PNG: avisa com o nome e não grava nada', () => {
    fs.writeFileSync(path.join(sources, 'ferrari.png'), 'não sou um png');
    expect(run()).toBe(1);
    expect(log.join('\n')).toContain('ferrari.png: o arquivo não é um PNG');
    expect(assetFiles()).toEqual([]);
  });

  test('logotipo que saiu da pasta sai do app também', () => {
    fs.writeFileSync(path.join(sources, 'ferrari.png'), logoPng());
    fs.writeFileSync(path.join(sources, 'porsche.png'), logoPng());
    expect(run()).toBe(0);
    fs.rmSync(path.join(sources, 'porsche.png'));
    expect(run()).toBe(0);
    expect(assetFiles()).toEqual(['ferrari.png']);
    expect(fs.readFileSync(index, 'utf8')).not.toContain('porsche');
  });

  test('pasta vazia: explica o que pôr lá', () => {
    expect(run()).toBe(1);
    expect(log.join('\n')).toContain('Nenhuma imagem');
  });
});
