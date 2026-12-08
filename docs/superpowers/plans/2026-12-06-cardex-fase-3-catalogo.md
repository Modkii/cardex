# Cardex Fase 3 (Catálogo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o catálogo de teste pelo catálogo real de carros esportivos (15 marcas, cada versão um card), editado pelo Gabriel em arquivos CSV na pasta `catalogo/` (Excel) e importado para os dados do app.

> **Mudança em 2026-12-08:** o plano foi escrito para uma planilha no Google Sheets. O conector do Google está numa conta que não é a modkii e não dá para trocar a conta só num chat, então o Gabriel escolheu arquivos CSV no projeto. As Tasks 1 a 5 ficaram como estavam; a Task 6 e os passos das Tasks 7 a 11 foram reescritos abaixo. Onde as Tasks 3 e 4 dizem "aba", leia "arquivo CSV".

**Architecture:** O app continua lendo o catálogo de arquivos JSON empacotados, agora um por marca (`src/catalog/data/brands/<marca>.json`) mais `collections.json`, montados por `assembleCatalog` e conferidos por `validateCatalog`. A pasta `catalogo/` é a fonte: o comando `npm run catalog:import` lê os CSV (do Excel em português ou do Sheets), valida tudo e só então reescreve os arquivos. As regras de leitura e validação são funções puras testadas com Jest; o comando é um runner fino em Node.

**Tech Stack:** Expo SDK 58 (Expo Go), TypeScript strict, Jest. O comando roda em Node 22 com o `typescript` que já está instalado (sem dependência nova).

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md` (seção 8 e 8.1; modelo de dados na 6.5; raridades na 6.4).

## Global Constraints

- **Custo zero:** arquivos CSV no próprio projeto; nenhum serviço pago e nenhuma conta. Os rascunhos saem do conhecimento do Claude, sem gastar créditos de busca ou scraping (Firecrawl etc.). Dado sem certeza fica em branco e vai para a coluna "Observações".
- **Contas:** nada no Google Drive (o conector está na conta "Hugo coelho", que não é modkii). Nada na conta ugguito.
- **Expo Go:** nenhuma biblioteca nova. O catálogo é JSON empacotado; o app não lê os CSV.
- **TypeScript strict** e **TDD** na leitura da planilha, na validação e na importação.
- Textos do app e mensagens de erro em **português do Brasil**.
- O banco não muda: a entrada continua sendo `Generation` no código e `generation_id` na tabela `sightings`.
- **IDs nunca mudam** depois de criados. `lamborghini-huracan-evo` já tem captura na nuvem e precisa continuar existindo.
- Formato de ID: `marca-modelo-versao`, minúsculas, sem acento, `^[a-z0-9]+(-[a-z0-9]+)*$`. Quando a versão tem o mesmo nome do modelo (ex.: "918 Spyder"), o ID da versão é o do modelo (`porsche-918-spyder`).
- Anos: `AAAA`, `AAAA–AAAA` ou `AAAA–hoje`, com meia-risca (–).
- Curiosidade: até 200 caracteres.
- Commits pequenos, autor Gabriel (`91396608+Modkii@users.noreply.github.com`), **sem** atribuição ao Claude; push para `origin main` ao fim de cada tarefa.
- **Pontos de parada:** as Tasks 7 a 11 param depois do rascunho e esperam a revisão do Gabriel nos CSV. Ali a execução para e só continua quando ele responder.

## Review Focus

1. **Gabriel renomeia uma versão na planilha:** o ID da coluna "ID" vence o nome, então o ID não muda; e se uma versão some, a importação lista os IDs removidos ("as capturas delas deixam de contar"). Testes nas Tasks 3 e 4.
2. **Números no formato brasileiro ou com unidade:** "5,6" vira 5.6, "1.270" e "68.881" viram 1270 e 68881, "1.234,5" vira 1234.5; "640 cv" é erro com aba e linha. Testes na Task 3.
3. **Planilha com "sujeira":** linhas vazias no meio e no fim, BOM no começo do CSV, cabeçalho em outra ordem ou com coluna a mais ("Observações"): tudo é aceito sem erro. Testes na Task 3.
4. **Versão repetida numa marca:** o mesmo ID em duas linhas é erro que cita as duas linhas, e nada é gravado. Testes nas Tasks 3 e 4.
5. **Aba com nome um pouco diferente da marca** ("BMW-M" × "BMW M", "Mercedes AMG" × "Mercedes-AMG"): casa pelo slug. Marca na aba "Marcas" sem aba e sem arquivo é erro. Testes na Task 4.

---

### Task 1: Validação e montagem do catálogo

**Files:**
- Modify: `src/domain/types.ts` (comentário em `Generation` e dois tipos novos)
- Create: `src/catalog/validate.ts`, `src/catalog/validate.test.ts`
- Create: `src/catalog/assemble.ts`, `src/catalog/assemble.test.ts`

**Interfaces:**
- Produces:
  - Em `types.ts`: `interface BrandFile { brand: Brand; models: CarModel[] }` e `interface CollectionsFile { collections: Collection[] }`. Comentário em `Generation`: "Uma entrada do catálogo. Desde a Fase 3, uma versão (ex.: 992 GT3)."
  - `assembleCatalog(brandFiles: BrandFile[], collectionsFile: CollectionsFile): Catalog` (marcas e modelos na ordem dos arquivos)
  - `validateCatalog(catalog: Catalog): string[]` (lista vazia = válido)
  - `ID_PATTERN`, `YEARS_PATTERN = /^\d{4}(–(\d{4}|hoje))?$/`, `MAX_FACT_LENGTH = 200`

Regras e mensagens de `validateCatalog` (cada teste confere que a mensagem **contém** o trecho entre aspas):
- ID fora de `ID_PATTERN` → `ID inválido: "<id>"`.
- ID repetido em marcas, modelos, versões ou coleções (cada lista à parte) → `ID repetido: "<id>"`.
- País fora de `^[A-Z]{2}$` → `país`.
- Modelo cujo `brandId` não existe → `marca "<brandId>" não existe`.
- ID de modelo que não começa com `<brandId>-` → `precisa começar com "<brandId>-"`; ID de versão diferente do ID do modelo e que não começa com `<modelId>-` → `precisa começar com "<modelId>-"`.
- Marca sem modelos → `sem modelos`; modelo sem versões → `sem versões`; nome vazio → `sem nome`.
- Anos fora de `YEARS_PATTERN` → `anos "<valor>"`; raridade fora das 6 → `raridade "<valor>"`; etiqueta fora de `ID_PATTERN` → `etiqueta "<valor>"`.
- Ficha: número ≤ 0 ou não finito; `hp` e `unitsProduced` não inteiros → `Potência`, `0–100`, `Vel. máx.` ou `Unidades`, conforme o campo.
- Curiosidade com mais de 200 caracteres → `curiosidade`.
- Coleção sem `rule` e sem `generationIds` → `sem regra`; etiqueta da regra que nenhuma versão tem → `etiqueta "<tag>" não existe`; ID da lista curada que não existe → `"<id>" não existe`.

- [ ] **Step 1: Testes que falham** em `validate.test.ts`, com um `validCatalog()` local (Porsche/DE, modelo `porsche-911` com `porsche-911-993` "1994–1998" lendario `['anos-90']` e `porsche-911-992-carrera` "2019–hoje" comum `['anos-2010']`; modelo `porsche-918-spyder` com a versão de mesmo ID; uma coleção pela etiqueta `anos-90` e uma curada com `['porsche-911-992-carrera']`): `validateCatalog(validCatalog())` é `[]`; depois uma mutação por teste para cada regra acima.
- [ ] **Step 2: Testes que falham** em `assemble.test.ts`: dois `BrandFile` (Porsche e Ferrari) e uma coleção → `brands` = `[porsche, ferrari]`, `models` = os da Porsche e depois os da Ferrari, `collections` = a recebida.
- [ ] **Step 3: Rodar** `npx jest src/catalog/validate.test.ts src/catalog/assemble.test.ts`. Expected: FAIL (módulos não existem).
- [ ] **Step 4: Implementar** os tipos, `assemble.ts` e `validate.ts` (só imports relativos e sem React, porque o comando da Task 4 roda fora do Metro).
- [ ] **Step 5: Rodar** os dois arquivos. Expected: PASS.
- [ ] **Step 6: Commit** `feat(catalog): catalog validation and assembly`.

### Task 2: Catálogo em arquivos por marca

**Files:**
- Create: `src/catalog/data/brands/ferrari.json`, `lamborghini.json`, `porsche.json`, `src/catalog/data/collections.json`, `src/catalog/data/index.ts`
- Delete: `src/catalog/catalog.json`
- Modify: `src/catalog/catalog.ts`, `src/catalog/catalog.test.ts`

**Interfaces:**
- Consumes: `assembleCatalog`, `validateCatalog`, `BrandFile`, `CollectionsFile` (Task 1).
- Produces: `src/catalog/data/index.ts` no formato que a Task 4 vai gerar:
  ```ts
  // Gerado por `npm run catalog:import`. Não edite à mão.
  import type { BrandFile, CollectionsFile } from '../../domain/types';
  import ferrari from './brands/ferrari.json';
  import lamborghini from './brands/lamborghini.json';
  import porsche from './brands/porsche.json';
  import collections from './collections.json';

  export const brandFiles = [ferrari, lamborghini, porsche] as BrandFile[];
  export const collectionsFile = collections as CollectionsFile;
  ```
  `getCatalog(): Catalog` passa a devolver `assembleCatalog(brandFiles, collectionsFile)`, calculado uma vez.

- [ ] **Step 1: Teste que falha** em `catalog.test.ts`: o bloco "catalog.json real (Fase 1)" vira "catálogo real" com `expect(validateCatalog(getCatalog())).toEqual([])`, mantendo "cobre as 6 raridades" e "uma coleção por etiqueta e outra curada". Sai "tem 3 marcas, 2 coleções".
- [ ] **Step 2: Rodar** `npx jest src/catalog/catalog.test.ts` com o `catalog.json` atual. Expected: PASS (o teste protege a troca de formato). Se acusar alguma regra, corrigir o dado mínimo no `catalog.json` antes de separar.
- [ ] **Step 3: Separar** o `catalog.json` atual nos três arquivos de marca e no `collections.json`, sem mudar dados (só o que a validação exigir), escrever o `index.ts` e trocar `getCatalog`. Apagar `catalog.json`. Atualizar o comentário "Catálogo da Fase 1" de `getCatalog`.
- [ ] **Step 4: Rodar** a suíte inteira (`npx jest`) e `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(catalog): one data file per brand`.

### Task 3: Leitura da planilha

**Files:**
- Create: `src/catalog/text.ts` (`normalizeText` sai de `catalog.ts`, que passa a reexportar)
- Create: `src/catalog/sheet/csv.ts`, `src/catalog/sheet/csv.test.ts`
- Create: `src/catalog/sheet/parseSheet.ts`, `src/catalog/sheet/parseSheet.test.ts`

**Interfaces:**
- Produces:
  - `parseCsv(text: string): string[][]` (RFC 4180: vírgula, aspas com `""`, quebra de linha dentro de aspas, CRLF ou LF, remove BOM, ignora a última linha vazia)
  - `slugify(text: string): string`
  - `normalizeYears(text: string): string`
  - `decadeTag(years: string): string | null`
  - `parseSheetNumber(text: string): number | undefined` (vazio → `undefined`; inválido → `NaN`)
  - `parseRarity(text: string): Rarity | null` (aceita nome ou id, sem acento nem caixa)
  - `interface SheetResult<T> { value: T; errors: string[] }`
  - `parseBrandsTab(rows: string[][]): SheetResult<Brand[]>` (colunas ID, Nome, País)
  - `parseBrandTab(brand: Brand, rows: string[][]): SheetResult<CarModel[]>` (colunas da seção 8 do spec)
  - `parseCollectionsTab(rows: string[][]): SheetResult<Collection[]>` (colunas ID, Nome, Etiqueta, Versões (IDs))

Cabeçalhos casam por `normalizeText` e pelo começo do nome: `modelo`, `versao`, `anos`, `raridade`, `etiquetas`, `potencia`, `0-100`/`0–100`, `vel`, `unidades`, `curiosidade`, `id`, em qualquer ordem; coluna desconhecida é ignorada. Linha toda vazia é pulada. Número da linha = posição na planilha (cabeçalho = linha 1). Modelos na ordem em que aparecem; ID do modelo = `<brandId>-<slugify(Modelo)>`; ID da versão = célula "ID" ou, vazia, `<modelId>-<slugify(Versão)>` (ou o próprio `modelId`, se os slugs forem iguais). Etiquetas separadas por vírgula, cada uma em `slugify`, mais a `decadeTag`, sem repetir. Na ficha só entram os campos preenchidos; curiosidade vazia some.

Mensagens exatas:
- `<Marca>: falta a coluna "<Coluna>"` (Modelo, Versão, Anos ou Raridade; nesse caso `value` é `[]`)
- `<Marca>, linha <n>: falta "<Coluna>"`
- `<Marca>, linha <n>: raridade "<texto>" não existe`
- `<Marca>, linha <n>: "<texto>" não é um número (<Cabeçalho da coluna>)`
- `<Marca>, linha <n>: anos "<texto>" fora do formato 1994–1998`
- `<Marca>, linhas <a> e <b>: o ID "<id>" se repete`
- `Marcas, linha <n>: falta "Nome"` e `Coleções, linha <n>: falta "Nome"`

- [ ] **Step 1: Testes que falham** em `csv.test.ts`: `'a,b\r\n1,2\r\n'` → `[['a','b'],['1','2']]`; `'n,f\n911,"Último, a ar"\n'` → `[['n','f'],['911','Último, a ar']]`; `'x\n"diz ""oi""\nlinha 2"\n'` → `[['x'],['diz "oi"\nlinha 2']]`; `'﻿a,b\n'` → `[['a','b']]`; `'a,b'` → `[['a','b']]`; `'a,,c'` → `[['a','','c']]`.
- [ ] **Step 2: Testes que falham** em `parseSheet.test.ts`, funções pequenas:
  - `slugify`: "Huracán" → `huracan`; "917/30" → `917-30`; "911 (992)" → `911-992`; "Mercedes-AMG" → `mercedes-amg`; "  GT3  RS " → `gt3-rs`; "F12tdf" → `f12tdf`.
  - `normalizeYears`: "1994 - 1998" → "1994–1998"; "2019-atual" → "2019–hoje"; "2019 – presente" → "2019–hoje"; "1970" → "1970".
  - `decadeTag`: "1994–1998" → `anos-90`; "1965" → `anos-60`; "2000" e "2003–2006" → `anos-2000`; "2019–hoje" → `anos-2010`; "2021–hoje" → `anos-2020`; "abc" → `null`.
  - **Review Focus 2:** `parseSheetNumber`: "5,6" → 5.6; "5.6" → 5.6; "1.270" → 1270; "68.881" → 68881; "1.234,5" → 1234.5; " 272 " → 272; "" → `undefined`; "640 cv" → `NaN`.
  - `parseRarity`: "Lendário", "lendario" e " LENDARIO " → `lendario`; "Mítico" → `mitico`; "Épico" → `epico`; "super" → `null`.
- [ ] **Step 3: Testes que falham** de `parseBrandTab` com a marca Lamborghini (IT), cabeçalho `Modelo, Versão, Anos, Raridade, Etiquetas, Potência (cv), 0–100 km/h (s), Vel. máx. (km/h), Unidades, Curiosidade, ID` e as linhas `Huracán | EVO | 2019-2023 | Raro | | 640 | 2,9 | 325 | | Huracán reestilizado com aerodinâmica ativa. |`, `Huracán | STO | 2021–2024 | Épico | pista | 640 | 3,0 | 310 | | |` e `Countach | LP400 | 1974-1978 | Mítico | | 375 | 5,6 | 290 | 157 | |`, mais uma linha vazia no meio e outra no fim:
  - devolve os modelos `lamborghini-huracan` (versões `lamborghini-huracan-evo` "2019–2023" raro `['anos-2010']` `{ hp: 640, zeroTo100: 2.9, topSpeedKmh: 325 }` com a curiosidade, e `lamborghini-huracan-sto` `['pista','anos-2020']` sem curiosidade) e `lamborghini-countach` (`lamborghini-countach-lp400` `['anos-70']` com `unitsProduced: 157`), sem erros.
  - **Review Focus 3:** colunas embaralhadas e uma coluna a mais "Observações" → mesmo resultado.
  - **Review Focus 1:** célula ID `lamborghini-huracan-evo` com Versão "EVO RWD" → o ID continua `lamborghini-huracan-evo` e o nome vira "EVO RWD".
  - Sem a coluna Raridade → `['Lamborghini: falta a coluna "Raridade"']`.
  - Raridade "Lendaria X" na linha 3 → `Lamborghini, linha 3: raridade "Lendaria X" não existe`.
  - "640 cv" na linha 2 → `Lamborghini, linha 2: "640 cv" não é um número (Potência (cv))`.
  - Anos vazio na linha 2 → `Lamborghini, linha 2: falta "Anos"`; anos "fim dos anos 90" → a mensagem de formato.
  - **Review Focus 4:** Huracán/EVO nas linhas 2 e 4 → `Lamborghini, linhas 2 e 4: o ID "lamborghini-huracan-evo" se repete`.
  - Modelo "918 Spyder" com Versão "918 Spyder" (marca Porsche) → versão com ID `porsche-918-spyder`.
- [ ] **Step 4: Testes que falham** de `parseBrandsTab` (linha `| Aston Martin | gb` → `{ id: 'aston-martin', name: 'Aston Martin', country: 'GB' }`; Nome vazio → a mensagem) e de `parseCollectionsTab` (linha `| Trindade dos hipercarros | | porsche-918-spyder, ferrari-laferrari` + quebra de linha + `mclaren-p1` → `{ id: 'trindade-dos-hipercarros', name: 'Trindade dos hipercarros', generationIds: ['porsche-918-spyder','ferrari-laferrari','mclaren-p1'] }` sem `rule`; linha `hipercarros | Hipercarros | hipercarro |` → `{ id: 'hipercarros', name: 'Hipercarros', rule: { tag: 'hipercarro' } }` sem `generationIds`).
- [ ] **Step 5: Rodar** `npx jest src/catalog/sheet`. Expected: FAIL (módulos não existem).
- [ ] **Step 6: Implementar** `text.ts`, `csv.ts` e `parseSheet.ts` (imports relativos, sem React).
- [ ] **Step 7: Rodar** `npx jest src/catalog` e `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 8: Commit** `feat(catalog): read catalog tabs from the spreadsheet`.

### Task 4: Comando `npm run catalog:import`

**Files:**
- Create: `src/catalog/sheet/importCatalog.ts`, `src/catalog/sheet/importCatalog.test.ts`
- Create: `scripts/catalog/runImport.ts` (Node: lê a pasta, escreve os arquivos e imprime o resumo)
- Create: `scripts/catalog-import.js` (CommonJS: registra `.ts` com `typescript.transpileModule`, com `module: CommonJS` e `esModuleInterop`, e chama `runImport`)
- Modify: `package.json` (`"catalog:import": "node scripts/catalog-import.js"`)

**Interfaces:**
- Consumes: Tasks 1 e 3.
- Produces:
  - `tabKey(name: string): string` = `slugify(name)`; `tabNameFromFile(fileName: string): string` (tira `.csv`/`.json` e fica com o texto depois do último `" - "`, como o Sheets nomeia: "Cardex — Catálogo - Porsche.csv" → "Porsche")
  - `interface ImportInput { tabs: Map<string, string[][]>; existing: { brandFiles: BrandFile[]; collectionsFile: CollectionsFile } }` (chave = `tabKey`)
  - `interface ImportPlan { brandFiles: BrandFile[]; collectionsFile: CollectionsFile; updatedBrandIds: string[]; collectionsUpdated: boolean; removedIds: string[]; errors: string[] }`
  - `planImport(input: ImportInput): ImportPlan`: exige a aba "Marcas" (`Falta a aba "Marcas"`); para cada marca dela, usa a aba cuja chave é `tabKey(nome)` ou `tabKey(id)`; sem aba, mantém o arquivo existente; sem aba e sem arquivo → `Marca "<Nome>": falta a aba e não há arquivo`. Aba "Coleções" presente substitui as coleções; ausente, mantém. Monta, roda `validateCatalog` e junta os erros. `removedIds` = IDs de versão que existiam e sumiram, em ordem alfabética.
  - `brandIndexSource(brandIds: string[]): string` (o `index.ts` da Task 2, com as marcas em ordem de ID; nome do import em camelCase: `aston-martin` → `astonMartin`, `bmw-m` → `bmwM`)
  - `runImport(dir: string, dataDir = 'src/catalog/data'): number` (código de saída). Lê `*.csv` com `parseCsv` e `*.json` como `string[][]` (formato do `get_values` do conector). Com erro, imprime e devolve 1 **sem gravar nada**. Sem erro, grava `brands/<id>.json` (JSON com 2 espaços e `\n` no fim) para as marcas atualizadas, `collections.json` se mudou e o `index.ts`. Imprime uma linha por marca (`Porsche: 48 versões`) e, se houver, `Versões removidas (as capturas delas deixam de contar): …`.

- [ ] **Step 1: Testes que falham** em `importCatalog.test.ts` (entradas em memória; `existing` com a Porsche do catálogo de teste):
  - `tabNameFromFile('Cardex — Catálogo - Porsche.csv')` → "Porsche"; `tabNameFromFile('Marcas.json')` → "Marcas".
  - Sem aba "Marcas" → erro `Falta a aba "Marcas"`.
  - Marcas com Porsche e Ferrari, aba só da Ferrari → a Ferrari vem da aba, a Porsche continua igual à existente, `updatedBrandIds` = `['ferrari']`.
  - **Review Focus 5:** marca "BMW M" com a aba "BMW-M" e marca "Mercedes-AMG" com a aba "Mercedes AMG" → as duas casam; marca sem aba e sem arquivo → a mensagem.
  - **Review Focus 1:** aba da Porsche sem a linha do 993 → `removedIds` = `['porsche-911-993']`.
  - **Review Focus 4:** aba com ID repetido → o erro da Task 3 aparece em `errors`.
  - Coleção curada com ID que não existe → o erro de `validateCatalog` aparece em `errors`.
  - `brandIndexSource(['porsche','aston-martin'])` contém `import astonMartin from './brands/aston-martin.json';` antes de `import porsche`, e `export const brandFiles = [astonMartin, porsche] as BrandFile[];`.
- [ ] **Step 2: Rodar** `npx jest src/catalog/sheet/importCatalog.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar** `importCatalog.ts`, `runImport.ts`, o shim e o script do `package.json`.
- [ ] **Step 4: Rodar** o teste e `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Conferir o comando de verdade:** numa pasta do scratchpad, `Marcas.csv` com as 3 marcas do catálogo de teste e `Porsche.csv` com as 5 versões atuais da Porsche mais uma nova; `npm run catalog:import -- <pasta>`. Expected: resumo com "Porsche: 6 versões" e `git diff` só em `porsche.json`. Depois um `Porsche.csv` com "640 cv". Expected: mensagem com aba e linha, código 1 e `git status` limpo. Desfazer com `git checkout src/catalog/data`.
- [ ] **Step 6: Commit** `feat(catalog): catalog import command`.

### Task 5: Os textos passam a dizer "versões"

**Files:**
- Modify: `src/app/(tabs)/index.tsx` ("Cardex · gerações capturadas" → "Cardex · versões capturadas")
- Modify: `src/app/brand/[id].tsx` e `src/app/collection/[id].tsx` (`… gerações` → `… versões`)
- Modify: `src/app/register.tsx` (placeholder "Marca, modelo ou geração" → "Marca, modelo ou versão")
- Modify: `__tests__/screens/cardex.test.tsx`, `__tests__/screens/register.test.tsx`
- Create: `__tests__/screens/brand.test.tsx`

- [ ] **Step 1: Testes que falham:** a Cardex mostra "Cardex · versões capturadas"; o registro tem o placeholder novo; em `brand.test.tsx` (mesmo padrão de `cardex.test.tsx`, `useLocalSearchParams` com `id: 'porsche'`), com uma captura de `porsche-911-993` aparece "1 / 4 versões".
- [ ] **Step 2: Rodar** os três arquivos. Expected: FAIL pelos textos.
- [ ] **Step 3: Trocar os textos.** Os comentários do código que falam em "geração" como entrada passam a dizer "versão" só onde descrevem o que a pessoa vê.
- [ ] **Step 4: Rodar** `npx jest` e `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: count versions in the progress labels`.

### Task 6: A pasta `catalogo/` e a leitura do CSV do Excel

**Files:**
- Modify: `src/catalog/sheet/csv.ts`, `src/catalog/sheet/csv.test.ts` (`detectDelimiter`, `parseCsv(text, delimiter?)`, `formatCsv(rows, delimiter = ';')`)
- Modify: `scripts/catalog/runImport.ts`, `scripts/catalog/runImport.test.ts` (`readTabs(dir)`, leitura em Windows-1252 quando o arquivo não é UTF-8), `scripts/catalog-import.js` (pasta padrão `catalogo`)
- Create: `scripts/catalog/catalogFolder.test.ts`, `catalogo/LEIA-ME.md`, `catalogo/Marcas.csv`, `catalogo/Colecoes.csv`, um CSV por marca

- [ ] **Step 1: Testes que falham:** `;` descoberto pela primeira linha (fora de aspas); vírgula decimal preservada na célula; `formatCsv` grava BOM + `;` + CRLF e `parseCsv(formatCsv(rows))` devolve `rows`; `runImport` lê um CSV com `;` e outro salvo em Windows-1252 (acentos e meia-risca 0x96).
- [ ] **Step 2: Implementar** e rodar. Expected: PASS.
- [ ] **Step 3: Teste que falha** em `catalogFolder.test.ts`: `planImport` com os CSV de `catalogo/` e os dados do app não tem erros, `updatedBrandIds` e `removedBrandIds` vazios e `collectionsUpdated` falso.
- [ ] **Step 4: Criar a pasta** com os dados atuais (3 marcas e 2 coleções), no formato do Excel em português, e o `LEIA-ME.md` (colunas, guia de raridade, regra do ID, como salvar e importar, cuidados com o Excel). `Marcas.csv` ganha as outras marcas a cada lote, porque marca listada sem arquivo é erro.
- [ ] **Step 5: Rodar** `npm run catalog:import`, `npx jest` e `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(catalog): catalog folder with CSV files for Excel`.

### Tasks 7 a 10: Rascunho, revisão e importação por lote

Mesmos passos para cada lote:
- **Task 7:** Porsche, Ferrari, Lamborghini. A Lamborghini precisa ter Huracán / EVO com ID `lamborghini-huracan-evo`.
- **Task 8:** McLaren, Aston Martin, Bugatti, Pagani, Koenigsegg.
- **Task 9:** Mercedes-AMG, BMW M, Audi.
- **Task 10:** Nissan, Toyota, Chevrolet, Ford.

- [ ] **Step 1: Rascunho** nos CSV do lote (e as linhas novas em `Marcas.csv`): só esportivos (de rua e de corrida), uma linha por versão, em ordem cronológica dentro do modelo. Raridade pelo guia da seção 8; ID preenchido pela regra de slug; ficha só com números de que há certeza; curiosidade verdadeira, curta e em pt-BR; etiquetas `pista` (carro de corrida) e `hipercarro` quando couber. Dúvidas vão para "Observações".
- [ ] **Step 2: Importar o rascunho:** `npm run catalog:import`. Expected: resumo sem erros. Rodar `npx jest` e `npx tsc --noEmit`. Expected: PASS. Conferir que `git diff --stat` só mexe em `catalogo/` e `src/catalog/data/`. Commit `feat(catalog): draft of <marcas do lote>` e push. (O rascunho entra no app na hora para o Gabriel ver enquanto revisa, e para o teste de sincronia continuar passando.)
- [ ] **Step 3: Parar e chamar o Gabriel:** dizer quais arquivos abrir, quantas versões por marca e por raridade, e as linhas com observação. **Esperar** ele dizer que revisou.
- [ ] **Step 4: Importar a revisão:** `npm run catalog:import`. Com erro, mostrar ao Gabriel arquivo, linha e mensagem; formato (número, anos) o Claude corrige e avisa; conteúdo só com o sim dele. Repetir até passar; depois `npx jest` e `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat(catalog): <marcas do lote> reviewed` e push.

### Task 11: Coleções e fechamento da fase

**Files:**
- Modify: `catalogo/Colecoes.csv`, `src/catalog/data/collections.json` (pela importação), `src/catalog/catalog.test.ts`

- [ ] **Step 1: Rascunho de `Colecoes.csv`** com os IDs já importados: uma por década que tenha versões, "Hipercarros" (`hipercarro`), "Carros de corrida" (`pista`), "Trindade dos hipercarros" (918 Spyder, LaFerrari, P1) e "Ícones dos pôsteres" (curada). Importar e commitar o rascunho, **parar e esperar** a revisão do Gabriel e importar a revisão, como nos lotes.
- [ ] **Step 2: Testes do catálogo real** em `catalog.test.ts`: as 15 marcas (porsche, ferrari, lamborghini, mclaren, aston-martin, bugatti, pagani, koenigsegg, mercedes-amg, bmw-m, audi, nissan, toyota, chevrolet, ford); as 6 raridades presentes; `getGenerationRef(getCatalog(), 'lamborghini-huracan-evo')` definido; `searchGenerations(getCatalog(), 'gt3 rs')` acha ao menos uma versão da Porsche; `searchGenerations(getCatalog(), 'huracan evo')[0].generation.id` é `lamborghini-huracan-evo`; `validateCatalog(getCatalog())` é `[]`.
- [ ] **Step 3: Rodar** `npx jest` e `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 4: Conferir as capturas na nuvem:** no SQL editor do painel (conta modkii), listar os `generation_id` de `sightings` que não estão no catálogo. Expected: nenhum.
- [ ] **Step 5: Commit** `feat(catalog): collections and real catalog checks` e push.
- [ ] **Step 6: Mostrar ao Gabriel** os critérios 8.1 com o resultado de cada um e pedir o teste no iPhone (busca, Huracán contando, tela da maior marca rolando, coleções). **Esperar a aprovação dele.**

## Depois do plano (fica com o Gabriel)

- A revisão de UI/UX que ele pediu (roteiro, "Depois").
- Novas marcas ou versões: editar os CSV de `catalogo/` e rodar `npm run catalog:import` (ele mesmo, ou pedindo ao Claude).
