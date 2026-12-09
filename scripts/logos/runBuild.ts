/**
 * `npm run logos:build`: lê um PNG por marca em `logos/fontes/<id da marca>.png`
 * e grava o logotipo de uma cor só em `assets/logos/<id>.png`, mais o
 * `src/catalog/brandLogos.ts` que o app importa.
 *
 * Só grava depois de gerar todos sem erro. Marca sem imagem fica de fora (o
 * cartão dela mostra só o nome, como antes).
 */
import fs from 'node:fs';
import path from 'node:path';

import { decodePng, encodePng } from '../scene/png';

import { fitWithin, keepFirstBlock, toMonochrome, trim } from './monochrome';

/** Maior tamanho do logotipo gerado, em pixels: sobra para o cartão no iPhone (3 pixels por ponto). */
export const MAX_WIDTH = 360;
export const MAX_HEIGHT = 240;

/**
 * Marcas que ficam só com o símbolo de cima. O logotipo da Mercedes traz o nome
 * "Mercedes-Benz" embaixo da estrela, e a marca do catálogo é a Mercedes-AMG.
 */
export const SYMBOL_ONLY: readonly string[] = ['mercedes-amg'];

export interface LogosBuildOptions {
  sourceDir: string;
  assetsDir: string;
  indexFile: string;
  brandIds: readonly string[];
  log: (line: string) => void;
  symbolOnly?: readonly string[];
}

interface BuiltLogo {
  id: string;
  png: Buffer;
  aspect: number;
}

function key(id: string): string {
  return /^[a-z_$][a-z0-9_$]*$/i.test(id) ? id : `'${id}'`;
}

function indexSource(logos: BuiltLogo[], requirePath: (id: string) => string): string {
  const entries = logos.map(
    (logo) => `  ${key(logo.id)}: { source: require('${requirePath(logo.id)}'), aspect: ${logo.aspect.toFixed(2)} },`,
  );
  return [
    '// Gerado por `npm run logos:build` a partir das imagens de logos/fontes/. Não edite à mão.',
    '',
    '/** Logotipo de uma marca: branco, com o desenho na transparência (o app pinta com o cinza do tema). */',
    'export interface BrandLogo {',
    '  source: number;',
    '  /** Largura ÷ altura. */',
    '  aspect: number;',
    '}',
    '',
    '/** Logotipo de cada marca que tem um, pelo ID da marca (marca sem logotipo fica de fora). */',
    `export const BRAND_LOGOS: Readonly<Partial<Record<string, BrandLogo>>> = {${entries.length > 0 ? '' : '};'}`,
    ...(entries.length > 0 ? [...entries, '};'] : []),
    '',
  ].join('\n');
}

export function runLogosBuild(options: LogosBuildOptions): number {
  const { sourceDir, assetsDir, indexFile, brandIds, log, symbolOnly = SYMBOL_ONLY } = options;
  const accepted = brandIds.join(', ');
  const files = fs.existsSync(sourceDir) ? fs.readdirSync(sourceDir).filter((f) => f.toLowerCase().endsWith('.png')) : [];
  if (files.length === 0) {
    log(`Nenhuma imagem em ${sourceDir}. Ponha lá um PNG por marca, com fundo transparente, chamado <id da marca>.png: ${accepted}.`);
    return 1;
  }

  let failed = false;
  for (const file of files) {
    if (!brandIds.includes(file.slice(0, -4).toLowerCase())) {
      log(`${file}: não é uma marca do catálogo. Nomes aceitos (com .png): ${accepted}.`);
      failed = true;
    }
  }

  const built: BuiltLogo[] = [];
  for (const id of brandIds) {
    const file = files.find((f) => f.slice(0, -4).toLowerCase() === id);
    if (file === undefined) continue;
    try {
      let image = toMonochrome(decodePng(fs.readFileSync(path.join(sourceDir, file))));
      if (symbolOnly.includes(id)) image = keepFirstBlock(image);
      image = fitWithin(trim(image, 0), MAX_WIDTH, MAX_HEIGHT);
      built.push({ id, png: encodePng(image), aspect: image.width / image.height });
    } catch (error) {
      log(`${file}: ${error instanceof Error ? error.message : String(error)}`);
      failed = true;
    }
  }
  if (failed) {
    log('Nada foi gravado.');
    return 1;
  }

  fs.mkdirSync(assetsDir, { recursive: true });
  for (const logo of built) {
    fs.writeFileSync(path.join(assetsDir, `${logo.id}.png`), logo.png);
    log(`${logo.id}: ${(logo.png.length / 1024).toFixed(0)} KB`);
  }
  // Logotipo que saiu da pasta sai do app, para o index não apontar para ele.
  for (const file of fs.readdirSync(assetsDir)) {
    if (file.endsWith('.png') && !built.some((logo) => `${logo.id}.png` === file)) fs.rmSync(path.join(assetsDir, file));
  }
  const fromIndex = path.relative(path.dirname(indexFile), assetsDir).split(path.sep).join('/');
  fs.mkdirSync(path.dirname(indexFile), { recursive: true });
  fs.writeFileSync(indexFile, indexSource(built, (id) => `${fromIndex}/${id}.png`));
  const missing = brandIds.filter((id) => !built.some((logo) => logo.id === id));
  if (missing.length > 0) log(`Sem logotipo ainda: ${missing.join(', ')} (o cartão mostra só o nome).`);
  log(`Gravado em ${assetsDir}.`);
  return 0;
}

/** Sem argumento, lê `logos/fontes/` do projeto. Outra pasta: `npm run logos:build -- <pasta>`. */
export function runLogosBuildCli(argv: string[]): number {
  const root = path.resolve(__dirname, '..', '..');
  // O catálogo gerado, lido pelo mesmo conversor de .ts do logos-build.js.
  const { brandFiles } = require('../../src/catalog/data/index.ts') as { brandFiles: { brand: { id: string } }[] };
  return runLogosBuild({
    sourceDir: argv[0] !== undefined ? path.resolve(argv[0]) : path.join(root, 'logos', 'fontes'),
    assetsDir: path.join(root, 'assets', 'logos'),
    indexFile: path.join(root, 'src', 'catalog', 'brandLogos.ts'),
    brandIds: brandFiles.map((file) => file.brand.id),
    log: (line) => console.log(line),
  });
}
