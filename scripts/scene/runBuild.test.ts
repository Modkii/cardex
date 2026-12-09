import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { SCENE_CYCLE } from '../../src/scene/vehicles';

import { encodePng, type RgbaImage } from './png';
import { runSceneBuild } from './runBuild';

/** Os nomes do ciclo, na ordem e separados por vírgula, como as mensagens os mostram. */
function cycleIds(skip: string[] = []): string {
  return SCENE_CYCLE.map((v) => v.id)
    .filter((id) => !skip.includes(id))
    .join(', ');
}

function carPng(): Buffer {
  const width = 60;
  const height = 40;
  const data = new Uint8Array(width * height * 4);
  for (let y = 10; y < 30; y++) for (let x = 8; x < 52; x++) data.set([x * 4, x * 4, x * 4, 255], (y * width + x) * 4);
  const image: RgbaImage = { width, height, data };
  return encodePng(image);
}

describe('runSceneBuild', () => {
  let root: string;
  let sources: string;
  let out: string;
  let log: string[];
  const run = () => runSceneBuild(sources, out, (line) => log.push(line), 120);
  const outFiles = () => (fs.existsSync(out) ? fs.readdirSync(out).sort() : []);

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'cardex-scene-'));
    sources = path.join(root, 'fontes');
    out = path.join(root, 'data');
    fs.mkdirSync(sources);
    log = [];
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  test('gera os veículos que têm imagem e avisa dos que faltam', () => {
    fs.writeFileSync(path.join(sources, 'jesko.png'), carPng());
    expect(run()).toBe(0);
    expect(outFiles()).toEqual(['index.ts', 'jesko.json']);
    const data = JSON.parse(fs.readFileSync(path.join(out, 'jesko.json'), 'utf8'));
    expect(data.id).toBe('jesko');
    expect(data.count).toBe(120);
    expect(data.dots).toHaveLength(360);
    const index = fs.readFileSync(path.join(out, 'index.ts'), 'utf8');
    expect(index).toContain("from './jesko.json'");
    expect(index).not.toContain('bronco');
    expect(log.join('\n')).toMatch(/jesko: 120 pontos/);
    expect(log.join('\n')).toContain(`Sem imagem ainda: ${cycleIds(['jesko'])}`);
  });

  test('o index segue a ordem do ciclo, não a dos arquivos', () => {
    fs.writeFileSync(path.join(sources, 'bronco.png'), carPng());
    fs.writeFileSync(path.join(sources, 'jesko.png'), carPng());
    fs.writeFileSync(path.join(sources, 'gt-63-s.png'), carPng());
    expect(run()).toBe(0);
    const index = fs.readFileSync(path.join(out, 'index.ts'), 'utf8');
    const list = index.slice(index.indexOf('SCENE_DATA'));
    expect(list.indexOf('jesko')).toBeLessThan(list.indexOf('bronco'));
    expect(list.indexOf('bronco')).toBeLessThan(list.indexOf('gt63S'));
    expect(index).toContain("import gt63S from './gt-63-s.json'");
  });

  test('tira do index o veículo cuja imagem saiu da pasta', () => {
    fs.writeFileSync(path.join(sources, 'jesko.png'), carPng());
    fs.writeFileSync(path.join(sources, 'bronco.png'), carPng());
    expect(run()).toBe(0);
    fs.rmSync(path.join(sources, 'bronco.png'));
    expect(run()).toBe(0);
    expect(outFiles()).toEqual(['index.ts', 'jesko.json']);
  });

  test('imagem com nome que não é do ciclo: erro com os nomes aceitos, nada gravado', () => {
    fs.writeFileSync(path.join(sources, 'fusca.png'), carPng());
    fs.writeFileSync(path.join(sources, 'jesko.png'), carPng());
    expect(run()).toBe(1);
    expect(log.join('\n')).toMatch(/fusca\.png/);
    expect(log.join('\n')).toContain(cycleIds());
    expect(outFiles()).toEqual([]);
  });

  test('PNG inválido: erro com o nome do arquivo, nada gravado', () => {
    fs.writeFileSync(path.join(sources, 'jesko.png'), carPng());
    fs.writeFileSync(path.join(sources, 'bronco.png'), 'isto é um JPEG renomeado');
    expect(run()).toBe(1);
    expect(log.join('\n')).toMatch(/bronco\.png: .*não é um PNG/);
    expect(outFiles()).toEqual([]);
  });

  test('pasta sem imagem, ou pasta que não existe', () => {
    expect(run()).toBe(1);
    expect(log.join('\n')).toMatch(/Nenhuma imagem/);
    log = [];
    sources = path.join(root, 'nao-existe');
    expect(run()).toBe(1);
    expect(log.join('\n')).toMatch(/Nenhuma imagem/);
  });
});
