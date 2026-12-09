/**
 * `npm run scene:build`: lê uma imagem por veículo em `cena/fontes/<id>.png`
 * e grava os pontos e a silhueta em `src/scene/data/<id>.json`, mais o
 * `index.ts` que o app importa.
 *
 * Só grava depois de gerar todos sem erro. Veículo do ciclo sem imagem fica
 * de fora (o app faz o ciclo com os que existem).
 */
import fs from 'node:fs';
import path from 'node:path';

import { DOT_COUNT, type SceneVehicleData } from '../../src/scene/sceneConfig';
import { SCENE_CYCLE } from '../../src/scene/vehicles';

import { buildVehicleData } from './buildVehicle';
import { decodePng } from './png';

/** `gt-63-s` vira `gt63S`, para servir de nome de variável no index. */
function variableName(id: string): string {
  return id.replace(/-(.)/g, (_, c: string) => c.toUpperCase());
}

function indexSource(ids: string[]): string {
  const imports = [...ids].sort().map((id) => `import ${variableName(id)} from './${id}.json';`);
  return [
    '// Gerado por `npm run scene:build` a partir das imagens de cena/fontes/. Não edite à mão.',
    "import type { SceneVehicleData } from '../sceneConfig';",
    '',
    ...imports,
    '',
    '/** Veículos com pontos gerados, na ordem do ciclo. */',
    `export const SCENE_DATA: SceneVehicleData[] = [${ids.map(variableName).join(', ')}];`,
    '',
  ].join('\n');
}

export function runSceneBuild(
  sourceDir: string,
  outDir: string,
  log: (line: string) => void,
  count: number = DOT_COUNT,
): number {
  const ids = SCENE_CYCLE.map((v) => v.id);
  const accepted = ids.join(', ');
  const files = fs.existsSync(sourceDir) ? fs.readdirSync(sourceDir).filter((f) => f.toLowerCase().endsWith('.png')) : [];
  if (files.length === 0) {
    log(`Nenhuma imagem em ${sourceDir}. Ponha lá um PNG por veículo, com o carro recortado, chamado <nome>.png: ${accepted}.`);
    return 1;
  }

  let failed = false;
  for (const file of files) {
    if (!ids.includes(file.slice(0, -4).toLowerCase())) {
      log(`${file}: não é um veículo do ciclo. Nomes aceitos (com .png): ${accepted}.`);
      failed = true;
    }
  }

  const built: SceneVehicleData[] = [];
  for (const id of ids) {
    const file = files.find((f) => f.slice(0, -4).toLowerCase() === id);
    if (file === undefined) continue;
    try {
      built.push(buildVehicleData(id, decodePng(fs.readFileSync(path.join(sourceDir, file))), count));
    } catch (error) {
      log(`${file}: ${error instanceof Error ? error.message : String(error)}`);
      failed = true;
    }
  }
  if (failed) {
    log('Nada foi gravado.');
    return 1;
  }

  fs.mkdirSync(outDir, { recursive: true });
  for (const data of built) {
    fs.writeFileSync(path.join(outDir, `${data.id}.json`), `${JSON.stringify(data)}\n`);
    log(`${data.id}: ${data.count} pontos`);
  }
  // Veículo que perdeu a imagem sai dos dados, para o index não apontar para ele.
  const missing = ids.filter((id) => !built.some((data) => data.id === id));
  for (const id of missing) fs.rmSync(path.join(outDir, `${id}.json`), { force: true });
  fs.writeFileSync(path.join(outDir, 'index.ts'), indexSource(built.map((data) => data.id)));
  if (missing.length > 0) log(`Sem imagem ainda: ${missing.join(', ')}`);
  log(`Gravado em ${outDir}.`);
  return 0;
}

/** Sem argumento, lê `cena/fontes/` do projeto. Outra pasta: `npm run scene:build -- <pasta>`. */
export function runSceneBuildCli(argv: string[]): number {
  const root = path.resolve(__dirname, '..', '..');
  const sourceDir = argv[0] !== undefined ? path.resolve(argv[0]) : path.join(root, 'cena', 'fontes');
  return runSceneBuild(sourceDir, path.join(root, 'src', 'scene', 'data'), (line) => console.log(line));
}
