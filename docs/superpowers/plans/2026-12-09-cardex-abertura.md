# Abertura do Cardex (logo em pontos que vira o One:1) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** ao abrir o app, pontos espalhados formam a logo, ela segura enquanto a sessão é lida e vira o Koenigsegg One:1 no lugar exato da cena da tela Cardex, com a interface entrando em fade; sem login, a logo se dissolve e a tela de entrar entra em fade.

**Arquitetura:** uma camada de abertura (`src/opening/`) por cima do app, na raiz, com o mesmo sprite e `Atlas` da cena e a mesma troca ponto a ponto (`src/scene/morph.ts`, `sparks.ts`). A cena diz onde está na tela por um contexto (`sceneAnchor`); a camada leva os pontos da logo até lá e some no mesmo commit do React em que a cena mostra os pontos dela. A logo de 5.000 pontos sai do gerador que já existe (`npm run logo:build`), na ordem da troca. Regras puras (fases e tempos, espalhar, dissolver, posicionar a logo) em módulos com TDD; o componente só liga relógio, shared values e desenho.

**Stack:** Expo SDK 58, expo-router, Skia 2.14 (`Atlas`, `Canvas`), Reanimated 4.7 (`useFrameCallback`, shared values, `useReducedMotion`), Jest com os mocks de `jest.setup.ts`. Nenhuma biblioteca nova.

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md`, seção 13 (e a 10 para a cena).

## Estado (2026-12-09): as seis tarefas estão no app; falta o Gabriel conferir no iPhone (13.6, item 5)
Commits: `ec4c4f8` (logo de 5.000 pontos), `01fb3b3` (fases, tempos e movimentos), `f28fa51` (a cena informa a posição e abre no carro pedido), `dde360a` (a camada de abertura), `120200c` (ligada na raiz, na navegação e na tela Cardex). Conferido com `npx jest` (973 testes), `npx tsc --noEmit`, o bundle do iOS (`npx expo export --platform ios`) e cinco quadros desenhados no CanvasKit com as contas da troca. As decisões tomadas fora do plano estão nos commits e no `CLAUDE.md` (a âncora medida de novo, o "Carregando…" que volta depois de 8 s, a abertura que termina em 3,0 s sem usuário).

## Restrições globais
- Custo zero; nada fora das contas modkii; nenhuma migration; nenhuma biblioteca nova (só o que já está no Expo Go).
- TypeScript strict; TDD nas regras; textos em pt-BR; sem `npx expo lint`.
- **Worklets sem valor padrão nos parâmetros** e sem criar objetos no laço (ver `src/scene/worklets.test.ts`); todo worklet novo entra nesse teste.
- A cena continua em 390 × 330 unidades, escalada por `screenWidth / 390` (`sceneLayout`); `DOT_COUNT = 5000`; o corte do alto é `SCENE_CROP_TOP = 44`.
- A camada usa o tema salvo (`useTheme()`); a cor só aparece na raridade (a logo é na cor do texto do tema).
- Commits pequenos, um por tarefa ou menos, sem linha de coautoria.
- Nada disto é visto num iPhone antes do item 5 de 13.6: o builder confere com `npx jest`, `npx tsc --noEmit` e, no fim, o bundle do Metro (`npx expo export --platform ios` dá erro de bundle sem subir servidor).

## Foco da revisão
1. A cena nunca informa a posição (erro, ou a aba Cardex não montou): a camada não pode ficar presa com a logo parada. Teste na Tarefa 2 (`openingFrame` dissolve quando `anchorAt` continua −1 depois de `ANCHOR_TIMEOUT_S`) e na Tarefa 4 (`OPENING_MAX_MS` chama `onDone`).
2. Sessão lida antes de a logo terminar de formar (leitura local, instantânea): a logo ainda forma inteira e segura o mínimo. Teste na Tarefa 2 (`readyAt = 0.1`).
3. O One:1 não está nos dados da cena: a abertura dissolve e a cena abre sorteada, sem erro. Teste na Tarefa 3 (`firstVehicleId` desconhecido) e na Tarefa 4 (`firstVehicle = null`).
4. Skia recusa a superfície do sprite (como no Jest): a camada só faz o fade e termina. Teste na Tarefa 4.
5. O usuário entra pelo login depois de uma abertura sem usuário: a cena monta normal, sem abertura de novo e com a troca automática ligada. Teste na Tarefa 5 (`useOpening()` devolve `opening: false` depois de `onDone`, e não volta a true).

---

### Task 1: A logo de 5.000 pontos para o app

**Arquivos:**
- Modificar: `scripts/logo/build.ts` (`LOGO.count`, `buildLogoData`, `runLogoBuildCli`)
- Criar: `scripts/logo/build.test.ts`
- Criar: `src/opening/openingConfig.ts`, `src/opening/logoDots.ts`, `src/opening/logoDots.test.ts`
- Gerar: `src/opening/data/logo.json`, `logo/logo-1024.png`, `logo/logo-1600x1000.png`

**Interfaces:**
- Consome: `DOT_COUNT`, `COORD_SCALE`, `SIZE_SCALE`, `SCENE_WIDTH`, `DOT_RADIUS` de `src/scene/sceneConfig.ts`; `orderForMorph(dots: number[], strips?: number): number[]` de `scripts/scene/buildVehicle.ts`; `stipple`, `densityAt` de `scripts/scene/stipple.ts`.
- Produz:
  - `src/opening/openingConfig.ts`: `export const LOGO_BOX = { width: 390, carWidth: 320 } as const` (a logo mora numa caixa de 390 de largura, como a cena, com o carro de 320 centrado); `export const LOGO_DOT_SIZE = 1.17` (tamanho do ponto cheio: raio 0,82 unidades, o mesmo das imagens); `export interface LogoData { count: number; height: number; dots: number[] }` (trios x × 20, y × 20, tamanho × 100, na ordem da troca; `height` em unidades).
  - `scripts/logo/build.ts`: `export function buildLogoData(density: LogoDensity, points: Float32Array): LogoData`.
  - `src/opening/logoDots.ts`: `export function loadLogo(data: LogoData): { dots: Float32Array; height: number }` (trios em unidades; lança `Error('Abertura: a logo deveria ter 5000 pontos. Rode npm run logo:build.')` se `count !== DOT_COUNT` ou `dots.length !== DOT_COUNT * 3`); `export const LOGO = loadLogo(logoJson)` (o JSON importado).

- [ ] **Passo 1: Testes do gerador** em `scripts/logo/build.test.ts`, com uma imagem sintética de 120 × 80: papel cinza (200), um retângulo vermelho (220, 30, 30) vazado de 2 px de espessura de (10, 10) a (90, 70), um traço a lápis (40) dentro dele e um pingo vermelho solto de 3 × 3 em (105, 5).

```ts
test('insideOutline fica só com o maior pedaço fechado pelo vermelho', ...)      // inside[(40,40)] === 1, inside[(106,6)] === 0, inside[(100,40)] === 0
test('fadeAt é 1 até fadeStart e 0 na traseira', ...)                              // fadeAt(0) === 1, fadeAt(LOGO.fadeStart) === 1, fadeAt(1) === 0, fadeAt(0.6) entre 0 e 1
test('buildLogoData tem DOT_COUNT trios, na caixa, na ordem da troca', ...)        // count === DOT_COUNT; dots.length === DOT_COUNT*3; x entre 35*20 e 355*20; y entre 0 e height*20; tamanho entre 0.75*LOGO_DOT_SIZE*100 e LOGO_DOT_SIZE*100 (±1); dots igual a orderForMorph(dots)
```

- [ ] **Passo 2: Rodar** `npx jest scripts/logo` → falha (`buildLogoData` não existe).

- [ ] **Passo 3: Implementar.** Em `scripts/logo/build.ts`: `count: DOT_COUNT` (importado); `buildLogoData` escala a caixa do recorte para `LOGO_BOX.carWidth`, centra em `LOGO_BOX.width`, y a partir de 0, tamanho `LOGO_DOT_SIZE * (0.75 + 0.25 * fadeAt(along))` (o mesmo encolhimento do `renderLogo`), passa por `orderForMorph`, quantiza como `buildVehicleData`. `runLogoBuildCli` sem argumentos grava também `src/opening/data/logo.json` (`JSON.stringify(data) + '\n'`), e com argumentos continua gravando só a imagem pedida. Criar `openingConfig.ts` só com o que esta tarefa produz (os tempos entram na Tarefa 2). Em `logoDots.ts`, `loadLogo` converte como `loadVehicles` (`/ COORD_SCALE`, tamanho `/ SIZE_SCALE`). O `tsconfig` já aceita JSON importado (`src/scene/data/index.ts` faz isso).

- [ ] **Passo 4:** `npx jest scripts/logo` → passa.

- [ ] **Passo 5: Gerar** `npm run logo:build` → grava `logo.json` e as duas imagens com 5.000 pontos. Olhar `logo/logo-1024.png` (Read): ainda a frente do carro, densa na frente, sumindo atrás, sem pingo solto.

- [ ] **Passo 6: Teste dos dados** em `src/opening/logoDots.test.ts`: `LOGO.dots.length === DOT_COUNT * 3`; todo x entre 0 e 390 e y entre 0 e `LOGO.height`; `loadLogo({ count: 10, height: 1, dots: [] })` lança. Rodar → passa.

- [ ] **Passo 7:** `npx tsc --noEmit` → passa. Commit: `feat(opening): the logo with 5,000 dots, in morph order, for the app`.

---

### Task 2: Fases, tempos e movimentos da abertura (regras puras)

**Arquivos:**
- Modificar: `src/opening/openingConfig.ts`
- Criar: `src/opening/timeline.ts`, `src/opening/timeline.test.ts`, `src/opening/motion.ts`, `src/opening/motion.test.ts`
- Modificar: `src/scene/worklets.test.ts` (entra `planDissolve`)

**Interfaces:**
- Consome: `planMorph`, `morphStep`, `MORPH_SECONDS`, `DotArray` de `src/scene/morph.ts`; `mulberry32(seed)` de `src/ink/inkDots.ts`.
- Produz, em `openingConfig.ts`: `export const OPENING = { formS: 1.2, holdMinS: 0.5, morphS: MORPH_SECONDS, dissolveS: 0.8, backdropS: 1.0, reducedFadeS: 0.4, anchorTimeoutS: 1.5, dissolveDistance: 40 } as const` e `export const OPENING_MAX_MS = 8000`.
- Produz, em `timeline.ts` (`openingFrame` e `phaseStart` são worklets, como `morph.ts`: a camada os chama a cada quadro na thread de UI):
  - `export type OpeningPhase = 'form' | 'hold' | 'morph' | 'dissolve' | 'done'`
  - `export interface OpeningInput { elapsed: number; readyAt: number; signedIn: boolean; anchorAt: number; reducedMotion: boolean }` (segundos desde a montagem; `readyAt` e `anchorAt` são −1 enquanto não aconteceram).
  - `export interface OpeningFrame { phase: OpeningPhase; progress: number; backdrop: number; dots: number }` (`progress` 0–1 dentro da fase; `backdrop` opacidade da camada preta; `dots` opacidade dos pontos, só muda com reduzir movimento).
  - `export function openingFrame(input: OpeningInput, config?: typeof OPENING): OpeningFrame`.
  - `export function phaseStart(input: OpeningInput, config?: typeof OPENING): number` (segundo em que a fase 3 começa: `max(formS + holdMinS, readyAt, anchorAt)` quando logado e com âncora; sem usuário, `max(formS + holdMinS, readyAt)`; com usuário e sem âncora até `readyAt + anchorTimeoutS`, dissolve a partir daí).
- Produz, em `motion.ts` (worklets, como `morph.ts`):
  - `export function scatterDots(logo: DotArray, count: number, width: number, height: number, seed: number, out: DotArray): void` (cada ponto nasce num lugar sorteado da caixa `width × height` em unidades, com tamanho 0,05; determinístico pela semente).
  - `export function planDissolve(from: DotArray, count: number, distance: number, out: DotArray): void` ('worklet'; o alvo de cada ponto é ele mesmo empurrado `distance` unidades na direção do centro de massa para fora, com tamanho 0).

- [ ] **Passo 1: Testes de `timeline.ts`** (valores com a config padrão; `signedIn: true`, `reducedMotion: false`, salvo onde dito):

```ts
test('forma até formS, com progresso 0–1 e a camada opaca')               // elapsed 0.6, readyAt -1, anchorAt -1 → phase 'form', progress 0.5, backdrop 1, dots 1
test('segura depois de formar enquanto a sessão não chega')               // elapsed 2.0, readyAt -1 → 'hold', backdrop 1
test('sessão lida cedo: ainda forma inteira e segura o mínimo')           // readyAt 0.1, anchorAt 0.2: elapsed 1.0 → 'form'; 1.6 → 'hold'; 1.75 → 'morph' progress ≈ 0.03
test('a fase 3 espera a sessão e a âncora')                                // readyAt 2.0, anchorAt 2.4 → phaseStart 2.4; elapsed 2.4 → 'morph' progress 0; 4.0 → 'done'
test('a camada preta some em backdropS a partir da fase 3')               // readyAt 1.7, anchorAt 1.7: elapsed 2.2 → backdrop 0.5; 2.7 → 0; antes de 1.7 → 1
test('sem usuário, dissolve em vez de virar o carro')                      // signedIn false, readyAt 2.0: elapsed 2.4 → 'dissolve' progress 0.5; 2.8 → 'done'; backdrop em 2.5 → 0.5
test('logado sem âncora, dissolve depois de anchorTimeoutS')              // signedIn true, readyAt 2.0, anchorAt -1: elapsed 3.0 → 'hold'; 3.6 → 'dissolve'
test('com reduzir movimento, só fades')                                    // reducedMotion: elapsed 0.2 → 'form' dots 0.5 progress 0.5; 1.0 → 'hold' dots 1; readyAt 1.7 → de 1.7 a 2.1 'dissolve' com dots caindo 1→0 e backdrop 1→0; 2.2 → 'done' (não existe 'morph' com reduzir movimento, mesmo logado e com âncora)
```

- [ ] **Passo 2:** `npx jest src/opening/timeline` → falha.

- [ ] **Passo 3: Implementar** `openingFrame` e `phaseStart` em `timeline.ts`; os tempos em `OPENING`. `progress` da fase 3 é `(elapsed − start) / morphS` (ou `/ dissolveS`); `backdrop = 1 − clamp((elapsed − start) / backdropS)`; `done` quando a fase 3 e o backdrop terminaram. Com reduzir movimento, a fase 3 é sempre `'dissolve'` com duração `reducedFadeS`, e `dots = 1 − progress`.

- [ ] **Passo 4:** `npx jest src/opening/timeline` → passa.

- [ ] **Passo 5: Testes de `motion.ts`**:

```ts
test('scatterDots espalha pela caixa, tamanho quase zero e determinístico')  // 300 pontos em 390 × 800: todo x em [0, 390], y em [0, 800], tamanho 0.05; duas chamadas com a mesma semente são iguais; semente 2 difere
test('planDissolve empurra para fora do centro e zera o tamanho')             // 4 pontos num quadrado em volta de (100, 100), distance 40: cada alvo fica a 40 do ponto, mais longe do centro; tamanho 0
test('planDissolve com morphStep: no fim, todos os pontos estão no alvo')     // planMorph(from, alvo, …) + morphStep(1, …) devolve o alvo
```

- [ ] **Passo 6:** rodar → falha. **Passo 7: Implementar** `scatterDots` (usa `mulberry32`; não precisa ser worklet: roda uma vez, no JS, antes do primeiro quadro) e `planDissolve` ('worklet'; laço sem alocar). **Passo 8:** rodar → passa.

- [ ] **Passo 9:** Em `src/scene/worklets.test.ts`, acrescentar `planDissolve`, `openingFrame` e `phaseStart` ao `onUiThread` (o resultado na thread de UI é igual ao do JS). Rodar `npx jest src/scene/worklets` → passa.

- [ ] **Passo 10:** `npx tsc --noEmit`; commit `feat(opening): phases, timing and the scatter and dissolve motions`.

---

### Task 3: A cena diz onde está e aceita o primeiro carro de fora

**Arquivos:**
- Criar: `src/scene/sceneAnchor.tsx`, `src/scene/sceneAnchor.test.tsx`
- Modificar: `src/scene/DotScene.tsx` (`DotSceneProps`, `SceneCanvas`), `src/scene/vehicles.ts`, `src/scene/vehicles.test.ts`

**Interfaces:**
- Produz, em `sceneAnchor.tsx`:
  - `export interface SceneAnchor { x: number; y: number; scale: number }` (canto superior esquerdo da cena inteira de 390 × 330 na janela, em pontos, com o corte já descontado, isto é, o `measureInWindow` do `Pressable` da cena; `scale = sceneLayout(width).scale`).
  - `export function SceneAnchorProvider({ children }): ReactElement`; `export function useSceneAnchor(): { anchor: SceneAnchor | null; report(anchor: SceneAnchor): void }`. Sem provider, `report` não faz nada e `anchor` é null (as telas de teste não precisam dele).
- Produz, em `vehicles.ts`: `export function vehicleIndex(vehicles: readonly LoadedVehicle[], id: string): number | undefined`.
- Produz, em `DotScene.tsx`, novas props em `DotSceneProps`: `firstVehicleId?: string` (abre nele; desconhecido ou ausente → sorteado), `dotsHidden?: boolean` (os dois `Atlas` do carro não são desenhados; o chão, o céu e a silhueta continuam), `autoAdvance?: boolean` (padrão true; false segura a troca automática e o toque).

- [ ] **Passo 1: Testes** em `sceneAnchor.test.tsx` (`renderHook` com e sem provider: `report({x: 0, y: 120, scale: 1.1})` → `anchor` igual; sem provider, `anchor` null depois de `report`) e em `vehicles.test.ts` (`vehicleIndex` acha `one-1` e devolve undefined para `nope`). Rodar → falha.

- [ ] **Passo 2: Implementar** `sceneAnchor.tsx` (context + `useState`) e `vehicleIndex`. Rodar → passa.

- [ ] **Passo 3: `DotScene.tsx`.** Em `SceneCanvas`: `const [round, setRound] = useState(() => { const forced = firstVehicleId !== undefined ? vehicleIndex(vehicles, firstVehicleId) : undefined; const order = shuffledOrder(vehicles.length); if (forced !== undefined) { ordem com forced na frente (tirar e pôr em 0) } return { order, position: 0 }; })`. `ref` no `Pressable`; em `onLayout`, `ref.current?.measureInWindow((x, y) => report({ x, y, scale: layout.scale }))`. Os dois `Atlas` só quando `!dotsHidden`. `autoAdvanceEnabled({ …, })` e `handlePress` ganham `&& autoAdvance`. O teste que já existe da tela Cardex (procure por `shuffledOrder` mockado nos testes de `src/app`) continua abrindo no Jesko; acrescentar um teste de `DotScene` com `firstVehicleId="one-1"` que mostra "Koenigsegg One:1" no rótulo, e um com `firstVehicleId="nope"` que mostra o primeiro da ordem mockada.

- [ ] **Passo 4:** `npx jest src/scene src/app` e `npx tsc --noEmit` → passam. Commit `feat(scene): the scene reports its anchor and opens on a given vehicle`.

---

### Task 4: A camada de abertura

**Arquivos:**
- Criar: `src/opening/OpeningOverlay.tsx`, `src/opening/OpeningOverlay.test.tsx`
- Modificar: `src/scene/DotScene.tsx` (exportar `createDotResources` e `DotResources`, ou movê-los para `src/scene/dotSprite.ts` e importar nos dois)

**Interfaces:**
- Consome: `LOGO` (Tarefa 1), `OPENING`, `OPENING_MAX_MS`, `openingFrame`, `scatterDots`, `planDissolve` (Tarefa 2), `useSceneAnchor` (Tarefa 3), `planMorph`, `morphStep`, `planSparks`, `sparkStep`, `SPARK_COUNT`, `SPARK_STRIDE`, `createDotResources`, `sceneLayout`, `DOT_COUNT`, `useTheme`, `useReducedMotion`.
- Produz: `export interface OpeningOverlayProps { firstVehicle: LoadedVehicle | null; sessionReady: boolean; signedIn: boolean; onDone(): void }` e `export function OpeningOverlay(props): ReactElement`.

Como fica (decisões do builder já tomadas):
- Uma `View` absoluta sobre tudo (`StyleSheet.absoluteFill`, `pointerEvents="none"` quando `backdrop < 1`, senão `"auto"`, para não deixar tocar no app por baixo da logo): um `Animated.View` preto (`theme.colors.bg`) com a opacidade `backdrop`, e um `Canvas` com `Group transform={[{ scale }]}` (`scale = sceneLayout(width).scale`, `width` e `height` de `useWindowDimensions`), dois `Atlas` (pontos e pontos soltos) com `opacity` = `dots`.
- Unidades: a caixa da tela em unidades é `width / scale × height / scale`. A logo fica centrada: `logoY = (height / scale − LOGO.height) / 2`; o layout da logo é `LOGO.dots` com `y + logoY`. O alvo do carro, quando a âncora chega: `one-1.dots` com `x + anchor.x / scale`, `y + anchor.y / scale`.
- Buffers (`Float32Array`, como em `DotScene`): `from`, `current`, `logoLayout`, `carLayout`, `ctrl`, `delay`, `sparkPlan`, `sparkLive`; `scatterDots` preenche `from` na montagem com a semente `Date.now() % 1000`.
- Relógio: `useFrameCallback`; `elapsed` em shared value; `readyAt`, `anchorAt` e `signedIn` em shared values gravadas por `useEffect` quando as props e a âncora mudam (segundos do relógio, não `Date.now()`). A cada quadro: `frame = openingFrame(...)` (worklet da Tarefa 2; a config `OPENING` vai na closure, nunca como valor padrão). Na primeira vez em cada fase, planejar: `form` → `planMorph(from, logoLayout, …, toque na frente da logo: x = 35 + logoX, y = logoY + LOGO.height × 0.85)`; `morph` → `planMorph(current cópia, carLayout, …, toque no centro da logo)` e `planSparks`; `dissolve` → `planDissolve(current, …, OPENING.dissolveDistance, alvo)` e `planMorph(current, alvo, …)`. Depois `morphStep(progress, …)` e as transformações, como na cena. Em `done`, `runOnJS(onDone)()` uma vez.
- `OPENING_MAX_MS`: um `setTimeout` chama `onDone` se a camada ainda estiver montada (cobre o relógio de quadros parado e o Skia sem sprite, que nos testes é o caso). Com `createDotResources` null, a camada não desenha pontos e termina por esse timer (ou por `done`, se o relógio rodar).

- [ ] **Passo 1: Testes** em `OpeningOverlay.test.tsx` (Skia mockado: sem sprite), com `jest.useFakeTimers()` e `renderWithProviders` de `src/test/providers.tsx` (ou só `ThemeProvider` + `SceneAnchorProvider`):

```ts
test('cobre a tela e chama onDone no máximo em OPENING_MAX_MS')     // render com firstVehicle null, sessionReady false → testID 'opening-backdrop' presente; avançar OPENING_MAX_MS − 1 → onDone não chamado; +1 → chamado uma vez
test('desmontar antes do fim não chama onDone')                       // unmount, avançar OPENING_MAX_MS → não chamado
test('só reduzir movimento também termina')                            // useReducedMotion mockado como true → onDone depois do timer
```

- [ ] **Passo 2:** rodar → falha. **Passo 3: Implementar** como descrito. **Passo 4:** rodar → passa.

- [ ] **Passo 5:** `npx tsc --noEmit`; commit `feat(opening): the overlay that forms the logo and hands the dots to the scene`.

---

### Task 5: Ligar na raiz, na navegação e na tela Cardex

**Arquivos:**
- Criar: `src/opening/OpeningProvider.tsx`, `src/opening/OpeningProvider.test.tsx`
- Modificar: `src/app/_layout.tsx`, `src/navigation/RootNavigator.tsx`, `src/navigation/RootNavigator.test.tsx`, `src/app/(tabs)/index.tsx`, `app.json`

**Interfaces:**
- Produz, em `OpeningProvider.tsx`: `export const OPENING_VEHICLE_ID = 'one-1'`; `export function OpeningProvider({ children })`: monta `SceneAnchorProvider`, lê `useAuth()` (`loading`, `user`), guarda `opening` (true na montagem; false depois de `onDone`, e nunca mais true) e renderiza `children` e, enquanto `opening`, `<OpeningOverlay firstVehicle={vehicle} sessionReady={!loading} signedIn={user !== null} onDone={…} />` por cima; `vehicle` vem de `sceneVehicles()` (exportar de `DotScene.tsx`) com `vehicleIndex`, ou null. `export function useOpening(): { opening: boolean; firstVehicleId: string | undefined }` (`firstVehicleId` é `OPENING_VEHICLE_ID` enquanto `opening` e também logo depois: a cena que já montou mantém o estado dela; a cena que monta depois do login recebe undefined).

- [ ] **Passo 1: Testes** em `OpeningProvider.test.tsx` (fake timers; `renderWithProviders` com `user` e sem): `useOpening().opening` é true na montagem e false depois de `OPENING_MAX_MS`; não volta a true quando `user` muda de null para `testUser` (rerender com outro `auth`); `firstVehicleId` é `'one-1'` enquanto `opening` e undefined numa montagem feita depois de `opening` ser false. Em `RootNavigator.test.tsx`: enquanto `getCurrentUser` não responde, o navegador **não** mostra "Carregando…" (renderiza nada); trocar o teste que espera o texto.

- [ ] **Passo 2:** rodar → falha. **Passo 3: Implementar.** `_layout.tsx`: `<OpeningProvider>` entre `SightingsProvider` e o resto, com `<RootNavigator />` dentro (a camada fica por cima porque é o último filho do provider, absoluta). `RootNavigator`: `if (loading) return null;`. `index.tsx` (Cardex): `const { opening, firstVehicleId } = useOpening();` e `<DotScene width={width} visible={…} firstVehicleId={firstVehicleId} dotsHidden={opening} autoAdvance={!opening} />`. `app.json`: no plugin `expo-splash-screen`, tirar `image` e `imageWidth` (fica só `backgroundColor: "#000000"`); apagar `assets/images/splash-icon.png` se nada mais o usar.

- [ ] **Passo 4:** `npx jest` inteiro e `npx tsc --noEmit` → passam. Commit `feat(opening): the app opens with the logo and hands off to the Cardex scene`.

---

### Task 6: Conferência fora do Jest e documentação

- [ ] **Passo 1:** `npx expo export --platform ios --output-dir "$TEMP/cardex-export"` (ou o scratchpad) → o bundle fecha sem erro; apagar a pasta depois.
- [ ] **Passo 2:** Um quadro da abertura desenhado no CanvasKit (como `groundShader.test.ts` faz): a logo em `logoY`, com os pontos de `LOGO`, sobre preto, 390 × 844 → salvar no scratchpad e olhar: a logo centrada, do tamanho de 82% da largura.
- [ ] **Passo 3:** No `CLAUDE.md`, atualizar o parágrafo "Logo (2026-12-09)": a abertura está no app (seção 13), não vista no iPhone; o que o próximo trabalho precisa saber: os tempos em `OPENING`, o encaixe mede a cena por `measureInWindow`, a abertura só acontece na montagem da raiz, o `RootNavigator` não mostra mais "Carregando…". Neste plano, uma seção "Estado" com os commits. Commit `docs: the opening is in the app, pending the iPhone check`.
- [ ] **Passo 4:** Pedir ao Gabriel para conferir no iPhone (13.6, item 5): logado (logo → One:1 sem pulo; a troca automática só depois), deslogado (dissolve → login), e com "reduzir movimento". Se houver pulo no fim da troca, o primeiro suspeito é a âncora (barra de status / área segura): comparar `anchor.y` com a posição real da cena.
