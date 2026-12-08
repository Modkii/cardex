import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseCsv } from '../../src/catalog/sheet/csv';
import { brandIndexSource, planImport, tabKey, tabNameFromFile } from '../../src/catalog/sheet/importCatalog';
import type { BrandFile, CollectionsFile } from '../../src/domain/types';

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Célula de uma aba em JSON: número de verdade vira texto com vírgula decimal, que é como a planilha é lida. */
function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  return typeof cell === 'number' ? String(cell).replace('.', ',') : String(cell);
}

/** Lê uma aba: CSV baixado do Sheets, ou JSON com as linhas (direto, ou em `values`). */
function readTab(path: string): string[][] {
  const text = readFileSync(path, 'utf8');
  if (/\.csv$/i.test(path)) return parseCsv(text);
  const parsed: unknown = JSON.parse(text);
  const rows: unknown = Array.isArray(parsed) ? parsed : (parsed as { values?: unknown } | null)?.values;
  if (!Array.isArray(rows)) throw new Error('esperava uma lista de linhas');
  return rows.map((row: unknown) => (Array.isArray(row) ? row.map(cellText) : []));
}

/**
 * Importa as abas da planilha (arquivos .csv ou .json de `dir`) para `dataDir`.
 * Com qualquer erro, mostra a aba e a linha e não grava nada. Devolve o código de saída.
 */
export function runImport(dir: string, dataDir = 'src/catalog/data', log: (line: string) => void = console.log): number {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    log(`Pasta não encontrada: ${dir}`);
    return 1;
  }

  const tabs = new Map<string, string[][]>();
  for (const file of readdirSync(dir).sort()) {
    if (!/\.(csv|json)$/i.test(file)) continue;
    try {
      tabs.set(tabKey(tabNameFromFile(file)), readTab(join(dir, file)));
    } catch (error) {
      log(`Não consegui ler "${file}": ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }

  const brandsDir = join(dataDir, 'brands');
  const collectionsPath = join(dataDir, 'collections.json');
  const existing = {
    brandFiles: existsSync(brandsDir)
      ? readdirSync(brandsDir)
          .filter((file) => file.endsWith('.json'))
          .sort()
          .map((file) => JSON.parse(readFileSync(join(brandsDir, file), 'utf8')) as BrandFile)
      : [],
    collectionsFile: existsSync(collectionsPath)
      ? (JSON.parse(readFileSync(collectionsPath, 'utf8')) as CollectionsFile)
      : { collections: [] },
  };

  const plan = planImport({ tabs, existing });
  if (plan.errors.length > 0) {
    log('Não importei nada. Corrija na planilha e rode de novo:');
    for (const error of plan.errors) log(`  - ${error}`);
    return 1;
  }

  mkdirSync(brandsDir, { recursive: true });
  for (const file of plan.brandFiles) {
    if (plan.updatedBrandIds.includes(file.brand.id)) writeFileSync(join(brandsDir, `${file.brand.id}.json`), toJson(file));
  }
  for (const id of plan.removedBrandIds) rmSync(join(brandsDir, `${id}.json`), { force: true });
  if (plan.collectionsUpdated || !existsSync(collectionsPath)) writeFileSync(collectionsPath, toJson(plan.collectionsFile));
  writeFileSync(join(dataDir, 'index.ts'), brandIndexSource(plan.brandFiles.map((file) => file.brand.id)));

  let total = 0;
  for (const file of plan.brandFiles) {
    const count = file.models.reduce((sum, model) => sum + model.generations.length, 0);
    total += count;
    const updated = plan.updatedBrandIds.includes(file.brand.id) ? ' (atualizada)' : '';
    log(`${file.brand.name}: ${count} ${count === 1 ? 'versão' : 'versões'}${updated}`);
  }
  const collections = plan.collectionsFile.collections.length;
  log(`Total: ${total} versões em ${plan.brandFiles.length} marcas, ${collections} coleções${plan.collectionsUpdated ? ' (atualizadas)' : ''}.`);
  if (plan.removedBrandIds.length > 0) log(`Marcas removidas: ${plan.removedBrandIds.join(', ')}`);
  if (plan.removedIds.length > 0) {
    log(`Versões removidas (as capturas delas deixam de contar): ${plan.removedIds.join(', ')}`);
  }
  if (plan.ignoredTabs.length > 0) {
    log(`Abas ignoradas (não batem com nenhuma marca da aba "Marcas"): ${plan.ignoredTabs.join(', ')}`);
  }
  return 0;
}
