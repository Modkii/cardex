import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { brandIndexSource } from '../../src/catalog/sheet/importCatalog';
import { runImport } from './runImport';

const PORSCHE = {
  brand: { id: 'porsche', name: 'Porsche', country: 'DE' },
  models: [
    {
      id: 'porsche-911',
      brandId: 'porsche',
      name: '911',
      generations: [{ id: 'porsche-911-993', name: '993', years: '1994–1998', rarity: 'lendario', tags: ['anos-90'], specs: {} }],
    },
  ],
};
const HEADER = 'Modelo,Versão,Anos,Raridade,Etiquetas,Potência (cv),"0–100 km/h (s)",Unidades,Curiosidade,ID';

let root: string;
let input: string;
let data: string;
let lines: string[];
const log = (line: string) => lines.push(line);
const read = (...parts: string[]) => readFileSync(join(data, ...parts), 'utf8');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'cardex-import-'));
  input = join(root, 'abas');
  data = join(root, 'data');
  mkdirSync(input);
  mkdirSync(join(data, 'brands'), { recursive: true });
  writeFileSync(join(data, 'brands', 'porsche.json'), `${JSON.stringify(PORSCHE, null, 2)}\n`);
  writeFileSync(join(data, 'collections.json'), `${JSON.stringify({ collections: [] }, null, 2)}\n`);
  lines = [];
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test('importa os CSV baixados do Sheets e grava a marca, o índice e o resumo', () => {
  writeFileSync(join(input, 'Cardex — Catálogo - Marcas.csv'), '\uFEFFID,Nome,País\r\nporsche,Porsche,DE\r\n');
  writeFileSync(
    join(input, 'Cardex — Catálogo - Porsche.csv'),
    `${HEADER}\r\n911,993,1994-1998,Lendário,,272,"5,6",68.881,"Último 911 refrigerado a ar.",\r\n911,992 GT3,2021-hoje,Épico,pista,510,"3,4",,,\r\n`,
  );

  expect(runImport(input, data, log)).toBe(0);

  const file = JSON.parse(read('brands', 'porsche.json'));
  expect(file.models[0].generations).toEqual([
    {
      id: 'porsche-911-993',
      name: '993',
      years: '1994–1998',
      rarity: 'lendario',
      tags: ['anos-90'],
      specs: { hp: 272, zeroTo100: 5.6, unitsProduced: 68881 },
      fact: 'Último 911 refrigerado a ar.',
    },
    { id: 'porsche-911-992-gt3', name: '992 GT3', years: '2021–hoje', rarity: 'epico', tags: ['pista', 'anos-2020'], specs: { hp: 510, zeroTo100: 3.4 } },
  ]);
  expect(read('brands', 'porsche.json').endsWith('}\n')).toBe(true);
  expect(read('index.ts')).toBe(brandIndexSource(['porsche']));
  expect(lines.join('\n')).toContain('Porsche: 2 versões');
});

test('com erro na planilha, mostra a aba e a linha e não grava nada', () => {
  const before = read('brands', 'porsche.json');
  writeFileSync(join(input, 'Marcas.csv'), 'ID,Nome,País\nporsche,Porsche,DE\nferrari,Ferrari,IT\n');
  writeFileSync(join(input, 'Porsche.csv'), `${HEADER}\n911,993,1994-1998,Lendário,,640 cv,,,,\n`);
  writeFileSync(join(input, 'Ferrari.csv'), `${HEADER}\nF40,F40,1987-1992,Lendário,,478,,,,\n`);

  expect(runImport(input, data, log)).toBe(1);

  expect(lines.join('\n')).toContain('Porsche, linha 2: "640 cv" não é um número (Potência (cv))');
  expect(read('brands', 'porsche.json')).toBe(before);
  expect(existsSync(join(data, 'brands', 'ferrari.json'))).toBe(false);
  expect(existsSync(join(data, 'index.ts'))).toBe(false);
});

test('lê o CSV que o Excel em português salva: ponto e vírgula e vírgula decimal', () => {
  writeFileSync(join(input, 'Marcas.csv'), '\uFEFFID;Nome;País\r\nporsche;Porsche;DE\r\n');
  writeFileSync(
    join(input, 'Porsche.csv'),
    '\uFEFFModelo;Versão;Anos;Raridade;Etiquetas;Potência (cv);0–100 km/h (s);Unidades;Curiosidade;ID;Observações\r\n' +
      '911;993;1994–1998;Lendário;;272;5,6;68881;"Último 911 a ar; o mais querido.";porsche-911-993;conferir\r\n' +
      ';;;;;;;;;;\r\n',
  );

  expect(runImport(input, data, log)).toBe(0);

  expect(JSON.parse(read('brands', 'porsche.json')).models[0].generations).toEqual([
    {
      id: 'porsche-911-993',
      name: '993',
      years: '1994–1998',
      rarity: 'lendario',
      tags: ['anos-90'],
      specs: { hp: 272, zeroTo100: 5.6, unitsProduced: 68881 },
      fact: 'Último 911 a ar; o mais querido.',
    },
  ]);
});

test('lê o CSV salvo sem UTF-8 (o "CSV separado por vírgulas" do Excel grava em Windows-1252)', () => {
  // Windows-1252: ã = E3, í = ED, á = E1, ç = E7, ê = EA, ú = FA, meia-risca = 96.
  const win1252 = (text: string) => Buffer.from([...text].map((ch) => (ch === '–' ? 0x96 : ch.charCodeAt(0))));
  writeFileSync(join(input, 'Marcas.csv'), win1252('ID;Nome;País\r\nlamborghini;Lamborghini;IT\r\n'));
  writeFileSync(
    join(input, 'Lamborghini.csv'),
    win1252('Modelo;Versão;Anos;Raridade;Potência (cv);Curiosidade\r\nHuracán;EVO;2019–2023;Épico;640;Aerodinâmica ativa.\r\n'),
  );

  expect(runImport(input, data, log)).toBe(0);

  const file = JSON.parse(read('brands', 'lamborghini.json'));
  expect(file.models[0].name).toBe('Huracán');
  expect(file.models[0].generations[0]).toEqual({
    id: 'lamborghini-huracan-evo',
    name: 'EVO',
    years: '2019–2023',
    rarity: 'epico',
    tags: ['anos-2010'],
    specs: { hp: 640 },
    fact: 'Aerodinâmica ativa.',
  });
});

test('aceita abas em JSON (valores lidos pelo conector), com números de verdade', () => {
  writeFileSync(join(input, 'Marcas.json'), JSON.stringify([['ID', 'Nome', 'País'], ['ferrari', 'Ferrari', 'IT'], ['porsche', 'Porsche', 'DE']]));
  writeFileSync(
    join(input, 'Ferrari.json'),
    JSON.stringify({ values: [['Modelo', 'Versão', 'Anos', 'Raridade', 'Potência (cv)', '0–100 km/h (s)', 'Unidades'], ['F40', 'F40', '1987–1992', 'Lendário', 478, 4.1, 1311], ['F50', 'F50', 1995, 'Exótico', null]] }),
  );

  expect(runImport(input, data, log)).toBe(0);

  const file = JSON.parse(read('brands', 'ferrari.json'));
  expect(file.brand).toEqual({ id: 'ferrari', name: 'Ferrari', country: 'IT' });
  expect(file.models[0].generations[0]).toMatchObject({ id: 'ferrari-f40', specs: { hp: 478, zeroTo100: 4.1, unitsProduced: 1311 } });
  expect(file.models[1].generations[0]).toMatchObject({ id: 'ferrari-f50', years: '1995', specs: {} });
  expect(read('index.ts')).toBe(brandIndexSource(['ferrari', 'porsche']));
});

test('marca tirada da aba "Marcas" tem o arquivo apagado e as versões avisadas', () => {
  writeFileSync(join(input, 'Marcas.csv'), 'ID,Nome,País\nferrari,Ferrari,IT\n');
  writeFileSync(join(input, 'Ferrari.csv'), `${HEADER}\nF40,F40,1987-1992,Lendário,,478,,,,\n`);

  expect(runImport(input, data, log)).toBe(0);

  expect(existsSync(join(data, 'brands', 'porsche.json'))).toBe(false);
  expect(lines.join('\n')).toContain('porsche-911-993');
  expect(read('index.ts')).toBe(brandIndexSource(['ferrari']));
});

test('pasta que não existe ou sem a aba "Marcas"', () => {
  expect(runImport(join(root, 'nao-existe'), data, log)).toBe(1);
  expect(lines.join('\n')).toContain('Pasta não encontrada');
  lines = [];
  expect(runImport(input, data, log)).toBe(1);
  expect(lines.join('\n')).toContain('Falta a aba "Marcas"');
});
