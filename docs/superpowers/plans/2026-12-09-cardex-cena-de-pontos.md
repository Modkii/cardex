# Cena de pontos na tela Cardex: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O topo da tela Cardex mostra um veículo feito de pontos (Jesko ao abrir) que, a cada toque, se desfaz e forma o próximo do ciclo, com anéis de suminagashi em movimento no chão.

**Architecture:** Um gerador em Node (`npm run scene:build`) lê uma imagem recortada por veículo e grava um JSON com 5.000 pontos já ordenados e a silhueta. O app só carrega esses JSONs: um `Canvas` do Skia desenha o chão num shader SkSL, a silhueta em preto e os pontos num `Atlas`, cujas transformações um worklet atualiza durante a troca. As regras (PNG, análise, pontilhado, ordem, troca, ciclo) são funções puras com teste.

**Tech Stack:** TypeScript strict, Jest (`jest-expo`), `@shopify/react-native-skia` 2.14, `react-native-reanimated` 4.7, Node `zlib`/`fs` no gerador. Nenhuma biblioteca nova.

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md`, seção 10.

## Global Constraints

- Custo zero e nenhuma dependência nova: só o que já está no `package.json` e os módulos do Node.
- Alvo: Expo Go no iPhone. Se algo exigir development build, parar e perguntar.
- TypeScript strict; TDD nas funções puras; textos do app em português do Brasil.
- Preto e branco: fundo `#000000`, pontos `#FFFFFF`. Cor só na raridade. Sem sombra e sem canto arredondado.
- Não rodar `npx expo lint`. Não subir outro servidor Expo na porta 8081.
- Os testes de `__tests__/screens/cardex.test.tsx` que já existem continuam passando sem alteração.
- Só a tela Cardex e arquivos novos. Exceções pequenas e aditivas: `src/components/Screen.tsx` (prop `top`), `jest.setup.ts` (mock do Skia), `package.json` (script), `.gitignore`.
- As imagens-fonte ficam em `cena/fontes/` e não entram no git.
- Commits pequenos na `main`, como Gabriel, sem atribuição ao Claude.
- A cena é desenhada em 390 × 330 e todos os veículos têm exatamente 5.000 pontos.

## Review Focus

1. **Toque no meio de uma troca:** a troca nova parte de onde os pontos estão, sem salto. Teste na Task 7 (`planMorph` a partir de um estado intermediário).
2. **Imagem sem transparência, com fundo branco:** o recorte vem do branco ligado à borda; branco dentro do carro continua sendo carro. Teste na Task 2.
3. **Veículo do ciclo sem imagem** (hoje são três): o gerador grava os que têm imagem, avisa quais faltam e sai com 0; o app faz o ciclo só com os prontos. Testes nas Tasks 5 e 6.
4. **PNG que o leitor não entende** (entrelaçado, 16 bits, paleta, ou outro formato com extensão `.png`): erro com o nome do arquivo e o que fazer, sem gravar nada. Testes nas Tasks 1 e 5.
5. **Tela mais estreita ou mais larga que 390:** a cena escala pela largura e o ponto do toque é convertido para a cena de 390. Teste na Task 6 (`sceneLayout`).

---

### Task 1: Leitor e gravador de PNG

**Files:**
- Create: `scripts/scene/png.ts`
- Test: `scripts/scene/png.test.ts`

**Interfaces:**
- Produces: `interface RgbaImage { width: number; height: number; data: Uint8Array }` (RGBA, 4 bytes por pixel); `decodePng(bytes: Uint8Array): RgbaImage`; `encodePng(image: RgbaImage, filter?: 0 | 1 | 2 | 3 | 4): Buffer` (sempre 8 bits RGBA, o filtro escolhido em todas as linhas).

- [ ] **Step 1: Testes que falham**
  - `ida e volta com cada filtro`: imagem 7 × 5 com bytes pseudoaleatórios; para `filter` de 0 a 4, `decodePng(encodePng(img, filter))` devolve `width`, `height` e `data` iguais.
  - `lê RGB sem alfa`: PNG tipo 2 montado no teste (IHDR + IDAT com `zlib.deflateSync` + IEND, CRC por `zlib.crc32`) vira RGBA com alfa 255.
  - `recusa o que não é PNG`: `decodePng(Buffer.from('GIF89a...'))` lança `/não é um PNG/`.
  - `recusa formatos não suportados`: IHDR com entrelaçamento 1, com 16 bits e com tipo de cor 3 lançam `/8 bits, RGB ou RGBA, sem entrelaçamento/`.
- [ ] **Step 2:** `npx jest scripts/scene/png.test.ts` falha por módulo inexistente.
- [ ] **Step 3: Implementar.** Assinatura, percorrer os chunks juntando os IDAT, `zlib.inflateSync`, desfazer os filtros 0 a 4 (Sub, Up, Average, Paeth) por linha. O gravador aplica o mesmo filtro em todas as linhas.
- [ ] **Step 4:** o teste passa. **Step 5:** commit `feat(scene): PNG reader and writer for the scene generator`.

### Task 2: Análise da imagem

**Files:**
- Create: `scripts/scene/analyze.ts`
- Test: `scripts/scene/analyze.test.ts`

**Interfaces:**
- Consumes: `RgbaImage`.
- Produces: `interface ImageAnalysis { width: number; height: number; hasAlpha: boolean; lum: Float32Array; mask: Uint8Array; edge: Float32Array; rim: Float32Array; box: { x0: number; y0: number; x1: number; y1: number }; black: number; white: number }` e `analyzeImage(image: RgbaImage): ImageAnalysis`.

Regras: `hasAlpha` quando mais de 2% dos pixels têm alfa < 128. Com alfa, `mask = alfa ≥ 128`. Sem alfa, fundo = pixels com luminância ≥ 0,965 ligados à borda (flood fill em 4 vizinhos). `lum` = luminância 0 a 1 composta sobre branco. `edge` = Sobel da luminância borrada (caixa 3 × 3) com o fundo valendo 0,5, zerado fora da máscara. `rim` = Sobel da máscara borrada. `box` = caixa da máscara. `black` e `white` = percentis 8 e 96 da luminância dentro da máscara.

- [ ] **Step 1: Testes que falham** (imagens pequenas montadas no teste)
  - `recorte pela transparência`: 20 × 12 transparente com um retângulo opaco em x 4..15, y 3..8 → `hasAlpha` true, `box` `{x0:4,y0:3,x1:15,y1:8}`, máscara 1 dentro e 0 fora.
  - `recorte pelo fundo branco`: 20 × 12 opaca branca, retângulo cinza-escuro em x 4..15, y 3..8 com um miolo branco em x 8..10, y 5..6 → `hasAlpha` false, mesma `box`, e a máscara do miolo é 1.
  - `borda no degrau de luminância`: retângulo opaco metade preto, metade branco → `edge` na coluna do degrau é maior que 0,5 e no meio de cada metade é menor que 0,05.
  - `contorno`: `rim` é maior que 0,5 num pixel da borda do retângulo e 0 longe dela.
  - `níveis`: no retângulo metade preto, metade branco, `black` < 0,1 e `white` > 0,9.
  - `imagem vazia`: tudo transparente lança `/não encontrei o carro/`.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit `feat(scene): image analysis (mask, edges, levels)`.

### Task 3: Pontilhado

**Files:**
- Create: `scripts/scene/stipple.ts`
- Test: `scripts/scene/stipple.test.ts`

**Interfaces:**
- Consumes: `ImageAnalysis`; `mulberry32(seed)` de `src/ink/inkDots.ts`.
- Produces:
  - `interface DensityMap { width: number; height: number; scale: number; data: Float32Array }` (`scale` = pixels do mapa por pixel da imagem).
  - `const STIPPLE = { up: 2, toneMin: 0.03, toneMax: 0.42, gamma: 1.5, edgeLow: 0.1, edgeHigh: 0.45, power: 1.4, rimGain: 0.8, iterations: 14 }`.
  - `densityMap(an: ImageAnalysis): DensityMap`: por pixel do mapa, com amostragem bilinear, `tom = toneMin + (toneMax − toneMin) · clamp((lum − black)/(white − black))^gamma` dentro da máscara (0 fora); `borda = smoothstep(edgeLow, edgeHigh, edge)`; `contorno = min(1, rim · rimGain)`; fora da máscara só entra pixel com `contorno ≥ 0,3`; densidade = `max(tom, borda, contorno)^power`.
  - `stipple(density: DensityMap, count: number, seed: number, iterations?: number): Float32Array`: pares x, y em pixels do mapa. Semeadura por rejeição, depois Lloyd ponderado (cada pixel com densidade > 0 vota no ponto mais próximo; o ponto vai para o centroide ponderado). Vizinho mais próximo com os pontos em baldes.
  - `densityAt(density: DensityMap, x: number, y: number): number`.

- [ ] **Step 1: Testes que falham**
  - `devolve exatamente count pontos, todos onde há densidade`: mapa 60 × 40 com densidade só num retângulo → 300 pontos, `length` 600, todos dentro do retângulo com folga de 1 pixel.
  - `mais pontos onde a densidade é maior`: metade esquerda 1, direita 0,25 → mais de 70% dos pontos na esquerda.
  - `a mesma semente dá os mesmos pontos`, `semente diferente dá pontos diferentes`.
  - `os pontos se afastam`: em densidade uniforme 40 × 40 com 100 pontos, a menor distância entre dois pontos é maior que 2.
  - `mapa sem densidade` lança `/sem área para pontilhar/`.
  - `densityMap`: análise de um retângulo metade claro, metade escuro → a média da densidade no lado claro é maior que no escuro, e é 0 longe do retângulo.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit `feat(scene): weighted stippling`.

### Task 4: Dados de um veículo

**Files:**
- Create: `src/scene/sceneConfig.ts`, `scripts/scene/buildVehicle.ts`
- Test: `scripts/scene/buildVehicle.test.ts`, `src/scene/sceneConfig.test.ts`

**Interfaces:**
- Produces em `sceneConfig.ts`: `SCENE_WIDTH = 390`, `SCENE_HEIGHT = 330`, `DOT_COUNT = 5000`, `COORD_SCALE = 20`, `SIZE_SCALE = 100`, `DOT_RADIUS = 0.7`, `PLACEMENT = { maxWidth: 350, maxHeight: 172, baseY: 236 }`, `interface SceneVehicleData { id: string; count: number; dots: number[]; silhouette: { png: string; x: number; y: number; width: number; height: number } }` (`dots` = trios inteiros x·20, y·20, tamanho·100; silhueta em unidades da cena, `png` em base64), `sceneLayout(screenWidth: number): { scale: number; width: number; height: number }`.
- Produces em `buildVehicle.ts`: `orderForMorph(dots: number[], strips?: number): number[]` (trios; ordena por x, corta em `strips` = 50 faixas de mesmo tamanho, ordena cada uma por y); `buildVehicleData(id: string, image: RgbaImage, count?: number, seed?: number): SceneVehicleData`.

Colocação: escala = `min(maxWidth / larguraDaCaixa, maxHeight / alturaDaCaixa)`; a caixa fica centrada em x e com a base em `baseY`. Tamanho do ponto = `0,72 + 0,4 · min(1, densidade no ponto)`. Silhueta = recorte da caixa, RGB 0 e o alfa da imagem (255 dentro da máscara quando a imagem não tem alfa).

- [ ] **Step 1: Testes que falham**
  - `sceneLayout(390)` = `{ scale: 1, width: 390, height: 330 }`; `sceneLayout(375).height` ≈ 317,31; `sceneLayout(430).scale` ≈ 1,1026.
  - `orderForMorph` mantém os mesmos trios (mesmo conjunto), e com 8 pontos em 2 faixas os 4 primeiros são os de menor x, em y crescente.
  - `buildVehicleData('teste', img, 400)` com um retângulo 120 × 60 opaco em fundo transparente: `count` 400, `dots.length` 1200, tudo inteiro; x entre `20·20` e `370·20`; maior y ≤ `236·20 + 20`; a caixa dos pontos tem ~350 de largura (± 6); silhueta com `width` 350 (± 1) e `y + height` = 236 (± 0,5); `decodePng(Buffer.from(silhouette.png, 'base64'))` tem o tamanho do recorte e alfa 255 no centro.
  - `é determinístico`: duas chamadas dão o mesmo JSON.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit `feat(scene): vehicle data from an image`.

### Task 5: Comando `scene:build` e os dados do Jesko e do Bronco

**Files:**
- Create: `scripts/scene/runBuild.ts`, `scripts/scene-build.js`, `src/scene/vehicles.ts` (só a lista do ciclo nesta task), `src/scene/data/index.ts`, `src/scene/data/jesko.json`, `src/scene/data/bronco.json`
- Modify: `package.json` (script `"scene:build": "node scripts/scene-build.js"`), `.gitignore` (`cena/fontes/`)
- Test: `scripts/scene/runBuild.test.ts`, `src/scene/data.test.ts`

**Interfaces:**
- Produces em `vehicles.ts`: `interface SceneVehicle { id: string; name: string; classLabel: string }` e `SCENE_CYCLE`: `jesko` "Koenigsegg Jesko" "Hipercarro"; `bronco` "Ford Bronco" "Off-road"; `vantage` "Aston Martin Vantage" "Esportivo"; `focus-rs` "Ford Focus RS" "Hatch"; `gt-63-s` "Mercedes-AMG GT 63 S" "Sedã".
- Produces em `runBuild.ts`: `runSceneBuild(sourceDir: string, outDir: string, log: (line: string) => void): number` e `runSceneBuildCli(argv: string[]): number` (padrões: `cena/fontes` e `src/scene/data`).
- Produces em `data/index.ts` (gerado): `export const SCENE_DATA: SceneVehicleData[]`, na ordem do ciclo, só com os veículos gerados.

Comportamento: para cada id do ciclo com `<id>.png` na pasta, gera os dados; só grava depois de gerar todos sem erro. Arquivo `.png` cujo nome não é um id do ciclo é erro (lista os ids válidos). Nenhuma imagem é erro. Erro de leitura sai como `<arquivo>: <mensagem>`, código 1, nada gravado. Sucesso: uma linha por veículo com o número de pontos, uma linha "Sem imagem ainda: ..." quando faltam, código 0.

- [ ] **Step 1: Testes que falham** (pasta temporária com `fs.mkdtempSync`, imagens pequenas feitas com `encodePng`; `count` reduzido por um parâmetro opcional de `runSceneBuild` para o teste ser rápido)
  - `gera os que têm imagem e avisa dos que faltam`: só `jesko.png` → código 0, existe `jesko.json`, `index.ts` importa só `jesko`, o log tem `/Sem imagem ainda: bronco, vantage, focus-rs, gt-63-s/`.
  - `ordem do ciclo no index`: `bronco.png` e `jesko.png` → em `index.ts`, `jesko` vem antes de `bronco`.
  - `nome desconhecido`: `fusca.png` → código 1, log `/fusca.png/` e `/jesko, bronco, vantage, focus-rs, gt-63-s/`, pasta de saída vazia.
  - `PNG inválido não grava nada`: `jesko.png` bom e `bronco.png` com texto → código 1, log `/bronco.png: /`, nenhum JSON gravado.
  - `pasta sem imagem`: código 1, log `/Nenhuma imagem/`.
- [ ] **Step 2:** falha. **Step 3:** implementar `runBuild.ts` e o `scene-build.js` (mesmo gancho de `.ts` do `scripts/catalog-import.js`). **Step 4:** passa.
- [ ] **Step 5: Gerar os dados reais.** Copiar as duas imagens do Gabriel para `cena/fontes/jesko.png` e `cena/fontes/bronco.png`, rodar `npm run scene:build`. Esperado: duas linhas com 5000 pontos e "Sem imagem ainda: vantage, focus-rs, gt-63-s".
- [ ] **Step 6: Teste dos dados gerados** em `src/scene/data.test.ts`: todo item de `SCENE_DATA` tem `count === DOT_COUNT`, `dots.length === 3 · DOT_COUNT`, x em `[0, 390·20]`, y em `[0, 330·20]`, tamanho em `[60, 120]`, id presente em `SCENE_CYCLE`, e `jesko` é o primeiro.
- [ ] **Step 7:** commit `feat(scene): scene:build command and the Jesko and Bronco dots`.

### Task 6: Ciclo e carga dos dados no app

**Files:**
- Modify: `src/scene/vehicles.ts`
- Test: `src/scene/vehicles.test.ts`

**Interfaces:**
- Produces: `interface LoadedVehicle extends SceneVehicle { dots: number[]; silhouette: SceneVehicleData['silhouette'] }` (`dots` já em unidades da cena: x, y, tamanho); `loadVehicles(data: readonly SceneVehicleData[]): LoadedVehicle[]`; `nextIndex(index: number, count: number): number`; `positionLabel(index: number, count: number): string` → `"1 / 2 · toque"`.

- [ ] **Step 1: Testes que falham**
  - `o ciclo tem os cinco veículos na ordem do Gabriel` (ids e classes da Task 5).
  - `loadVehicles` põe na ordem do ciclo mesmo com os dados fora de ordem, deixa de fora quem não tem dados e converte `[200, 400, 85]` em `[10, 20, 0.85]`.
  - `loadVehicles` lança `/5000 pontos/` se um veículo tem outra contagem, e `/não está no ciclo/` para id desconhecido.
  - `nextIndex(0, 2)` = 1, `nextIndex(1, 2)` = 0, `nextIndex(4, 5)` = 0, `nextIndex(0, 1)` = 0.
  - `positionLabel(0, 2)` = `'1 / 2 · toque'`.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit `feat(scene): vehicle cycle`.

### Task 7: Troca entre duas formas

**Files:**
- Create: `src/scene/morph.ts`
- Test: `src/scene/morph.test.ts`

**Interfaces:**
- Produces (todas com a diretiva `'worklet'`, sem alocar):
  - `MORPH_SECONDS = 1.6`, `MORPH_SPAN = 0.66`.
  - `easeInOutCubic(t: number): number`.
  - `planMorph(from: number[], to: number[], count: number, tapX: number, tapY: number, phases: readonly number[], ctrl: number[], delay: number[]): void`. Para cada ponto: desvio `fx = sin(ay/37 + φ0) + sin((ax + ay)/53 + φ1)`, `fy = cos(ax/41 + φ2) + sin((ax − ay)/47 + φ3)`, amplitude `10 + 0,35 · distância(a, b)`, controle = ponto médio + desvio · amplitude; `delay = (distância do ponto ao toque / maior distância) · (1 − MORPH_SPAN)`.
  - `morphStep(progress: number, from: number[], to: number[], ctrl: number[], delay: number[], count: number, out: number[]): void`: `t = clamp((progress − delay)/MORPH_SPAN)`, `e = easeInOutCubic(t)`, posição = Bézier quadrática, tamanho = interpolação linear.
  - `silhouetteOpacity(progress: number): { previous: number; current: number }`: `previous = 1 − smoothstep(0,1; 0,55)`, `current = smoothstep(0,45; 0,9)`.

- [ ] **Step 1: Testes que falham** (4 pontos escritos à mão)
  - `no começo os pontos estão na origem e no fim no destino` (`morphStep` com 0 e com 1, `toBeCloseTo`).
  - `o ponto mais perto do toque sai primeiro e o mais longe por último`: `delay` do mais perto 0, do mais longe `1 − MORPH_SPAN`; em `progress = 0.1` só o mais perto saiu do lugar.
  - `o caminho é curvo mas limitado`: no meio do caminho, a distância do ponto à reta origem–destino é ≤ `2 · (10 + 0,35 · d)`.
  - `troca a partir do meio de outra troca` (Review Focus 1): `out` de uma troca em 0,5 vira `from` de um novo `planMorph`; `morphStep(0)` devolve exatamente esse estado.
  - `silhouetteOpacity(0)` = `{1, 0}`, `(1)` = `{0, 1}`, e em 0,5 os dois estão entre 0 e 1.
  - `easeInOutCubic`: 0 → 0, 0,5 → 0,5, 1 → 1.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit `feat(scene): morph between two dot layouts`.

### Task 8: Shader do chão

**Files:**
- Create: `src/scene/groundShader.ts`
- Test: `src/scene/groundShader.test.ts`

**Interfaces:**
- Produces: `GROUND = { cx: 195, cy: 206, radius: 310, squash: 0.24, rings: 6, period: 5.2, water: 0.36, cell: 5.2, dotRadius: 0.6 }`; `GROUND_SKSL: string`; `groundUniforms(seconds: number, surge: number, pixel: number): { uClock: number; uTime: number; uCenter: number[]; uRadius: number; uSquash: number; uPixel: number }` (worklet; `uClock = seconds / period + surge`, `pixel` = tamanho de um pixel do aparelho em unidades da cena).

O shader, por pixel: estrelas (grade de 20, uma por célula com chance 0,55 acima de y = 150, piscando); desfaz o balanço da água; leva o pixel ao plano do chão (`x/R`, `y/(R·squash)`), área `A = r²`; com `n = floor(uClock)`, `s = fract(uClock)`, `AD = 1/rings`: geração `g = floor(A/AD + 1 − s)`, deslocamento `off = AD·(g − 1 + s)`, área de nascimento `a = A − off`; procura nas 3 × 3 células em volta do ponto de nascimento um ponto sorteado (hash por célula e por `n − g`), que só existe se `a/AD ≥ water`, com chance `perfil · 0,92 · (0,12 + 0,88 · some)`, onde `perfil = 1 − (2t − 1)^6` e `some = (1 − smoothstep(0,42; 1; A)) · smoothstep(0; 0,03; A)`; leva o candidato de volta à tela e pinta se o pixel cai dentro do raio do ponto.

- [ ] **Step 1: Testes que falham**
  - `groundUniforms(10.4, 1, 0.33)` → `uClock` ≈ 3, `uTime` 10,4, `uCenter` `[195, 206]`, `uRadius` 310, `uSquash` 0,24, `uPixel` 0,33.
  - `o shader compila`: carrega `canvaskit-wasm` (dependência do próprio `@shopify/react-native-skia`) e `CanvasKit.RuntimeEffect.Make(GROUND_SKSL)` não é null; os uniforms declarados são exatamente as chaves de `groundUniforms`.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa.
- [ ] **Step 5: Conferir o desenho** numa página de rascunho (fora do repositório) que roda o `GROUND_SKSL` no CanvasKit, ao lado da maquete.
- [ ] **Step 6:** commit `feat(scene): ground ink shader`.

### Task 9: A cena na tela Cardex

**Files:**
- Create: `src/scene/DotScene.tsx`
- Modify: `src/components/Screen.tsx` (prop `top?: ReactNode`, desenhada acima do cabeçalho, dentro da rolagem), `src/app/(tabs)/index.tsx`, `jest.setup.ts` (mock do Skia: `Atlas`, `Group`, `Image`, `notifyChange` e as fábricas usadas, com `Skia.Surface.Make` e `Skia.Image.MakeImageFromEncoded` devolvendo null)
- Test: `__tests__/screens/cardex.test.tsx` (só testes novos)

**Interfaces:**
- Consumes: `loadVehicles`, `nextIndex`, `positionLabel`, `SCENE_DATA`, `sceneLayout`, `planMorph`, `morphStep`, `silhouetteOpacity`, `GROUND_SKSL`, `groundUniforms`.
- Produces: `DotScene({ width }: { width: number })`.

Comportamento: `Pressable` com `accessibilityRole="button"` e `accessibilityLabel` `"<nome>, <classe>. Trocar de veículo."`; dentro, o `Canvas` (largura da tela, altura de `sceneLayout`) com um `Group` em escala e, em ordem, o chão (`Fill` + `Shader`), as duas silhuetas (`Image` com opacidade de `silhouetteOpacity`) e o `Atlas`; por cima, o rótulo (nome, classe em cinza, posição em cinza). Um `useFrameCallback` atualiza o relógio do chão e, enquanto há troca, chama `morphStep` e regrava as 5.000 transformações. O toque muda o índice no React, grava o pedido de troca num shared value (o worklet faz o `planMorph` no quadro seguinte, a partir das posições atuais) e adianta uma gota no chão (`withTiming` de 1,8 s). O relógio para quando a tela perde o foco. Sprite e shader nulos não quebram a tela.

Na tela: `top` = `DotScene` + bloco com a frase (`AppText` cinza com "carro" em branco, 22/28) e `Button label="Capturar"`, que chama `router.push('/capture')`.

- [ ] **Step 1: Testes novos que falham**
  - `mostra o Jesko ao abrir`: `getByText('KOENIGSEGG JESKO')`, `getByText('HIPERCARRO')`, `getByText('1 / 2 · TOQUE')`.
  - `o toque na cena troca de veículo e dá a volta`: `fireEvent.press(getByLabelText(/Trocar de veículo/))` → `FORD BRONCO`, `OFF-ROAD`, `2 / 2 · TOQUE`; outro toque → `KOENIGSEGG JESKO`.
  - `Capturar abre a aba de captura`: `fireEvent.press(getByText('CAPTURAR'))` → `mockPush` chamado com `'/capture'`.
  - `a frase aparece`: `getByText(/que você vê na rua vira um card/)`.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** `npx jest` inteiro passa e `npx tsc --noEmit` não acusa nada.
- [ ] **Step 5:** commit `feat(cardex): dot scene with the vehicle cycle on the first screen`.

### Task 10: Conferência e iPhone

- [ ] **Step 1:** `npx jest` e `npx tsc --noEmit` passam; `git status` só tem os arquivos deste plano.
- [ ] **Step 2:** pedir ao Gabriel para recarregar o app no Expo Go (servidor já aberto em `exp://192.168.0.3:8081`) e dizer se o Jesko aparece, se a troca para o Bronco é suave e se a tinta do chão se move como ele quer.
- [ ] **Step 3:** quando chegarem as imagens do Vantage, do Focus RS e do GT 63 S: copiar para `cena/fontes/`, `npm run scene:build`, `npx jest`, commit `feat(scene): <veículo> dots`.
