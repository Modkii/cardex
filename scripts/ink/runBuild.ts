/**
 * `npm run ink:build`: roda a simulação de tinta do portfólio para cada chapa
 * de `plateSpecs.ts` e grava os pontos em `src/ink/plates/<id>.json`, mais o
 * `index.ts` que o app importa. Leva vários minutos; só precisa rodar de novo
 * quando um pedido de chapa muda. Com nomes de chapas depois do comando
 * (`npm run ink:build -- perfil cardex`), refaz só essas.
 */
import fs from 'node:fs';
import path from 'node:path';

import { buildPlate, type PlateSpec } from './buildPlate';
import { PLATE_SPECS } from './plateSpecs';

function indexSource(ids: string[]): string {
  const sorted = [...ids].sort();
  return [
    '// Gerado por `npm run ink:build` (a simulação de tinta do portfólio, em scripts/ink/). Não edite à mão.',
    "import type { InkPlate } from '../plate';",
    '',
    ...sorted.map((id) => `import ${id} from './${id}.json';`),
    '',
    '/** As chapas de tinta do app: os pontos já marmorizados, prontos para desenhar. */',
    `export const INK_PLATES = { ${sorted.join(', ')} } satisfies Record<string, InkPlate>;`,
    '',
  ].join('\n');
}

export function runInkBuild(
  outDir: string,
  log: (line: string) => void,
  specs: PlateSpec[] = PLATE_SPECS,
  only: string[] = [],
): number {
  const ids = specs.map((spec) => spec.id);
  const unknown = only.filter((id) => !ids.includes(id));
  if (unknown.length > 0) {
    log(`Chapa desconhecida: ${unknown.join(', ')}. As que existem: ${[...ids].sort().join(', ')}.`);
    return 1;
  }
  const chosen = only.length > 0 ? specs.filter((spec) => only.includes(spec.id)) : specs;
  // As chapas que não vão ser refeitas precisam já estar na pasta, ou o index apontaria para um arquivo que não existe.
  const missing = specs.filter((spec) => !chosen.includes(spec) && !fs.existsSync(path.join(outDir, `${spec.id}.json`)));
  if (missing.length > 0) {
    log(`Falta o arquivo de: ${missing.map((spec) => spec.id).join(', ')}. Rode "npm run ink:build" sem nomes para gerar todas.`);
    return 1;
  }

  const plates = chosen.map((spec) => {
    const plate = buildPlate(spec);
    log(`${plate.id}: ${plate.count} pontos`);
    return plate;
  });

  fs.mkdirSync(outDir, { recursive: true });
  const keep = new Set(ids.map((id) => `${id}.json`));
  for (const file of fs.readdirSync(outDir)) {
    if (file.endsWith('.json') && !keep.has(file)) fs.rmSync(path.join(outDir, file), { force: true });
  }
  for (const plate of plates) fs.writeFileSync(path.join(outDir, `${plate.id}.json`), `${JSON.stringify(plate)}\n`);
  fs.writeFileSync(path.join(outDir, 'index.ts'), indexSource(ids));
  log(`Gravado em ${outDir}.`);
  return 0;
}

export function runInkBuildCli(only: string[] = process.argv.slice(2)): number {
  const root = path.resolve(__dirname, '..', '..');
  return runInkBuild(path.join(root, 'src', 'ink', 'plates'), (line) => console.log(line), PLATE_SPECS, only);
}
