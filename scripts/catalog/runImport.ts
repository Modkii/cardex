import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TextDecoder } from 'node:util';

import { parseCsv } from '../../src/catalog/sheet/csv';
import { brandIndexSource, planImport, tabKey, tabNameFromFile } from '../../src/catalog/sheet/importCatalog';
import type { BrandFile, CollectionsFile } from '../../src/domain/types';

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Célula de uma aba em JSON: número de verdade vira texto com vírgula decimal, que é como a planilha é lida. */
function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  return typeof cell === 'number' ? String(cell).replace('.', ',') : String(cell);
}

/** Os bytes 0x80 a 0x9F do Windows-1252 (meia-risca em 0x96, aspas curvas, euro); o resto é igual ao Latin-1. */
const WINDOWS_1252_HIGH = [
  0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f,
  0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e, 0x178,
];

/** Feito à mão porque o `TextDecoder('windows-1252')` do Node 22 lê esses bytes como Latin-1 e perde a meia-risca. */
function decodeWindows1252(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) {
    text += String.fromCharCode(byte >= 0x80 && byte <= 0x9f ? (WINDOWS_1252_HIGH[byte - 0x80] ?? byte) : byte);
  }
  return text;
}

/** UTF-8; se não for (o Excel grava "CSV separado por vírgulas" em Windows-1252), lê como Windows-1252. */
function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return decodeWindows1252(bytes);
  }
}

/** Lê uma aba: CSV (do Excel ou do Sheets), ou JSON com as linhas (direto, ou em `values`). */
function readTab(path: string): string[][] {
  const text = decodeText(readFileSync(path));
  if (/\.csv$/i.test(path)) return parseCsv(text);
  const parsed: unknown = JSON.parse(text);
  const rows: unknown = Array.isArray(parsed) ? parsed : (parsed as { values?: unknown } | null)?.values;
  if (!Array.isArray(rows)) throw new Error('esperava uma lista de linhas');
  return rows.map((row: unknown) => (Array.isArray(row) ? row.map(cellText) : []));
}

/** Lê os arquivos .csv e .json de uma pasta, um por aba, pela `tabKey` do nome. Lança erro se algum não puder ser lido. */
export function readTabs(dir: string): Map<string, string[][]> {
  const tabs = new Map<string, string[][]>();
  for (const file of readdirSync(dir).sort()) {
    if (!/\.(csv|json)$/i.test(file)) continue;
    try {
      tabs.set(tabKey(tabNameFromFile(file)), readTab(join(dir, file)));
    } catch (error) {
      throw new Error(`Não consegui ler "${file}": ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return tabs;
}

/**
 * Importa a pasta do catálogo (um .csv por aba; também aceita .json) para `dataDir`.
 * Com qualquer erro, mostra a aba e a linha e não grava nada. Devolve o código de saída.
 */
export function runImport(dir: string, dataDir = 'src/catalog/data', log: (line: string) => void = console.log): number {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    log(`Pasta não encontrada: ${dir}`);
    return 1;
  }

  let tabs: Map<string, string[][]>;
  try {
    tabs = readTabs(dir);
  } catch (error) {
    log(error instanceof Error ? error.message : String(error));
    return 1;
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
