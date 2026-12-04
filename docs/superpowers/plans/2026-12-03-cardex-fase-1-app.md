# Cardex — Fase 1 (App) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App Expo completo e offline: login local, câmera/galeria, registro manual, card com raridade + suminagashi e Cardex por marca/coleção com progresso, rodando no Expo Go do iPhone.

**Architecture:** expo-router para as telas; lógica de domínio (catálogo, coleções, progresso, pontos da tinta) em funções puras testadas; acesso a dados atrás das interfaces `AuthService` e `SightingsRepository`, injetadas por um `ServicesProvider`. Na Fase 1 as implementações são locais; a Fase 2 troca por Supabase sem mexer nas telas.

**Tech Stack:** Expo (SDK do Expo Go atual), TypeScript strict, expo-router, @shopify/react-native-skia, react-native-reanimated, expo-camera, expo-image-picker, expo-image-manipulator, expo-file-system, expo-crypto, @react-native-async-storage/async-storage, expo-font + @expo-google-fonts, jest-expo, @testing-library/react-native.

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md`

## Global Constraints

- Somente bibliotecas incluídas no Expo Go, instaladas com `npx expo install <pkg>`. Se alguma não funcionar no Expo Go, PARE e avise o Gabriel.
- TypeScript `strict: true`. Sem `any` em código de domínio.
- Todos os textos visíveis em português do Brasil.
- Fase 1 sem rede: nenhuma chamada HTTP, nenhum Supabase.
- Tema escuro apenas: fundo `#000000`, texto `#FFFFFF`; nenhuma cor fora das raridades.
- Raridades (id → nome, cor, intensidade): `comum` Comum `#8C8C8C` 0.15 · `raro` Raro `#3D7BFF` 0.30 · `epico` Épico `#9B5CFF` 0.50 · `lendario` Lendário `#E8B23A` 0.70 · `exotico` Exótico `#D7263D` 0.85 · `mitico` Mítico multicolor [`#3D7BFF`,`#9B5CFF`,`#E8B23A`,`#D7263D`] 1.00.
- Foto: lado maior ≤ 1600 px, JPEG qualidade 0.8, nunca ampliar.
- Senha mínima: 6 caracteres. E-mail validado por formato.
- Progresso conta **gerações**; fora do catálogo e gerações inexistentes não contam.
- Visual do portfólio: preto e branco, minimalista, brutalista (bordas retas 1px, sem sombras). Fontes: perguntar ao Gabriel as do portfólio; provisório Space Grotesk + JetBrains Mono.

## Review Focus

1. **Geração removida do catálogo** (troca de catálogo na Fase 3) com capturas antigas salvas → nada quebra; progresso ignora; card mostra "Carro não encontrado no catálogo". Teste em Task 3 e Task 9.
2. **Permissão de câmera/galeria negada** → mensagem "Permita o acesso … nos Ajustes" + botão para abrir Ajustes; sem crash. Teste em Task 8.
3. **Usuário cancela câmera/galeria** → volta para Capturar sem abrir Registrar. Teste em Task 8.
4. **Busca com acento/maiúscula** ("huracan" acha "Huracán", "PORSCHE 993" acha 911 993). Teste em Task 2.
5. **Toque duplo em "Registrar"** → só uma captura salva (botão desabilitado enquanto salva). Teste em Task 8.

---

### Task 1: Scaffold e verificação no Expo Go

**Files:**
- Create: projeto via `npx create-expo-app@latest cardex` (template padrão com expo-router), `jest.config.js`, `app/_layout.tsx` (temporário), `app/index.tsx` (tela de verificação temporária)

**Interfaces:**
- Produces: projeto rodando; script `npm test`.

- [ ] **Step 1:** Criar o projeto, ativar `strict` no `tsconfig.json`, remover telas de exemplo do template.
- [ ] **Step 2:** Instalar com `npx expo install`: `@shopify/react-native-skia react-native-reanimated expo-camera expo-image-picker expo-image-manipulator expo-file-system expo-crypto @react-native-async-storage/async-storage expo-font @expo-google-fonts/space-grotesk @expo-google-fonts/jetbrains-mono`; dev: `jest-expo jest @testing-library/react-native @types/jest`.
- [ ] **Step 3:** Configurar Jest com preset `jest-expo` e o mock oficial do AsyncStorage (`@react-native-async-storage/async-storage/jest/async-storage-mock`). Criar `src/smoke.test.ts` com `expect(1 + 1).toBe(2)`.
- [ ] **Step 4:** Run `npm test` → Expected: 1 passed.
- [ ] **Step 5:** Tela temporária `app/index.tsx` que desenha um círculo Skia animado com Reanimated, um botão que pede permissão da câmera e um que abre a galeria.
- [ ] **Step 6:** Run `npx expo start`, abrir no Expo Go do iPhone. Expected: círculo animando, prompts de permissão aparecendo, galeria abrindo. **Se algo falhar, pare e avise o Gabriel.**
- [ ] **Step 7:** `git init` (se necessário) e commit `chore: scaffold expo app and verify expo go libs`.

### Task 2: Domínio — tipos, raridades e catálogo

**Files:**
- Create: `src/domain/types.ts`, `src/domain/rarity.ts`, `src/catalog/catalog.json`, `src/catalog/catalog.ts`, `src/catalog/fixture.ts`
- Test: `src/domain/rarity.test.ts`, `src/catalog/catalog.test.ts`

**Interfaces:**
- Produces (`types.ts`):
```ts
export type Rarity = 'comum' | 'raro' | 'epico' | 'lendario' | 'exotico' | 'mitico';
export interface Brand { id: string; name: string; country: string }
export interface Specs { hp?: number; zeroTo100?: number; topSpeedKmh?: number; unitsProduced?: number }
export interface Generation { id: string; name: string; years: string; rarity: Rarity; tags: string[]; specs: Specs; fact?: string }
export interface CarModel { id: string; brandId: string; name: string; generations: Generation[] }
export interface Collection { id: string; name: string; rule?: { tag: string }; generationIds?: string[] }
export interface Catalog { brands: Brand[]; models: CarModel[]; collections: Collection[] }
export interface GenerationRef { generation: Generation; model: CarModel; brand: Brand }
export interface User { id: string; email: string }
export interface Sighting { id: string; userId: string; generationId: string | null; customName: string | null; photoUri: string; takenAt: string; source: 'camera' | 'gallery'; lat: number | null; lng: number | null; createdAt: string }
export type NewSighting = Omit<Sighting, 'id' | 'userId' | 'createdAt' | 'photoUri'> & { sourcePhotoUri: string };
```
- Produces (`rarity.ts`): `RARITY_ORDER: Rarity[]` (comum→mitico); `interface RarityMeta { id: Rarity; label: string; colors: string[]; intensity: number }`; `rarityMeta(r: Rarity): RarityMeta` (valores das Global Constraints; não-míticas têm `colors` com 1 item); `compareRarity(a: Rarity, b: Rarity): number` (negativo se `a` é mais comum).
- Produces (`catalog.ts`), todas puras recebendo o catálogo:
  `getCatalog(): Catalog` (lê o JSON) · `getBrands(c): Brand[]` (ordem alfabética) · `getModelsByBrand(c, brandId): CarModel[]` · `getGenerationsForBrand(c, brandId): Generation[]` · `getGenerationRef(c, generationId): GenerationRef | undefined` · `getGenerationsForCollection(c, collectionId): Generation[]` · `getCollectionsForGeneration(c, generationId): Collection[]` · `searchGenerations(c, query: string): GenerationRef[]`
- `fixture.ts` exporta `testCatalog: Catalog` (pequeno, para testes) — o `catalog.json` da Fase 1 segue o spec 6.5 (3 marcas, 6 raridades, 2 coleções).

- [ ] **Step 1: Testes que falham**
```ts
// rarity.test.ts
test('ordem das raridades', () => expect(RARITY_ORDER).toEqual(['comum','raro','epico','lendario','exotico','mitico']));
test('meta do lendário', () => expect(rarityMeta('lendario')).toEqual({ id: 'lendario', label: 'Lendário', colors: ['#E8B23A'], intensity: 0.7 }));
test('mítico multicolor', () => expect(rarityMeta('mitico').colors).toHaveLength(4));
test('compareRarity', () => expect(compareRarity('comum', 'mitico')).toBeLessThan(0));
// catalog.test.ts (usa testCatalog)
test('coleção une tag e lista curada sem repetir', ...)          // ids esperados exatos do fixture
test('coleção ignora generationIds desconhecidos', ...)
test('busca ignora acento e caixa', () => expect(searchGenerations(testCatalog, 'huracan').map(r => r.generation.id)).toContain('lamborghini-huracan-lp610'));
test('busca por marca + geração', () => expect(searchGenerations(testCatalog, 'PORSCHE 993')[0].generation.id).toBe('porsche-911-993'));
test('busca vazia retorna []', () => expect(searchGenerations(testCatalog, '  ')).toEqual([]));
test('getGenerationRef de id inexistente é undefined', ...)
test('catalog.json real tem as 6 raridades e ids únicos', ...)
```
- [ ] **Step 2:** Run `npm test` → FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar. Busca: normalizar com `normalize('NFD')` removendo diacríticos, minúsculas; dividir a consulta em termos; uma geração casa se **todos** os termos aparecem em `"<marca> <modelo> <geração>"`; máximo 30 resultados.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: domain types, rarity meta and catalog queries`.

### Task 3: Progresso e estatísticas

**Files:**
- Create: `src/progress/progress.ts`
- Test: `src/progress/progress.test.ts`

**Interfaces:**
- Consumes: tipos e `compareRarity`, `getGenerationRef` (Task 2).
- Produces:
```ts
export interface Progress { captured: number; total: number; ratio: number }
export function capturedGenerationIds(c: Catalog, sightings: Sighting[]): Set<string>; // só ids existentes no catálogo
export function progressFor(generationIds: string[], captured: Set<string>): Progress;
export function sightingCountByGeneration(sightings: Sighting[]): Map<string, number>;
export function rarestSighting(c: Catalog, sightings: Sighting[]): { sighting: Sighting; rarity: Rarity } | null;
export function formatProgress(p: Progress): string; // "12 / 48" ou "—" se total 0
```

- [ ] **Step 1: Testes que falham**
```ts
test('conta cada geração uma vez', ...)                 // 3 capturas da mesma geração → captured 1
test('ignora fora do catálogo e ids removidos', ...)    // generationId null e 'id-que-nao-existe' → não entram
test('total zero → ratio 0 e "—"', () => { const p = progressFor([], new Set()); expect(p).toEqual({ captured: 0, total: 0, ratio: 0 }); expect(formatProgress(p)).toBe('—'); });
test('formatProgress', () => expect(formatProgress({ captured: 12, total: 48, ratio: 0.25 })).toBe('12 / 48'));
test('mais rara; empate → mais recente', ...)
test('sem capturas válidas → null', ...)
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: progress and stats`.

### Task 4: Camada de dados local

**Files:**
- Create: `src/data/AuthService.ts`, `src/data/SightingsRepository.ts`, `src/data/photo.ts`, `src/data/local/LocalAuthService.ts`, `src/data/local/LocalSightingsRepository.ts`, `src/data/services.tsx`
- Test: `src/data/photo.test.ts`, `src/data/local/LocalAuthService.test.ts`, `src/data/local/LocalSightingsRepository.test.ts`

**Interfaces:**
- Produces:
```ts
// AuthService.ts
export type AuthErrorCode = 'invalid_email' | 'weak_password' | 'email_taken' | 'invalid_credentials';
export class AuthError extends Error { constructor(public code: AuthErrorCode) }
export interface AuthService {
  getCurrentUser(): Promise<User | null>;
  signUp(email: string, password: string): Promise<User>;
  signIn(email: string, password: string): Promise<User>;
  signOut(): Promise<void>;
}
// SightingsRepository.ts
export interface SightingsRepository {
  list(userId: string): Promise<Sighting[]>;              // mais recente primeiro
  add(userId: string, input: NewSighting): Promise<Sighting>;
}
// photo.ts
export const MAX_PHOTO_EDGE = 1600; export const PHOTO_QUALITY = 0.8;
export function computeResize(width: number, height: number, maxEdge?: number): { width: number; height: number } | null; // null = não redimensionar
export function preparePhoto(uri: string): Promise<{ uri: string; width: number; height: number }>;
// services.tsx
export interface Services { auth: AuthService; sightings: SightingsRepository; catalog: Catalog }
export function createServices(): Services;                       // Fase 1: implementações locais
export function ServicesProvider(props: { services?: Services; children: React.ReactNode }): JSX.Element;
export function useServices(): Services;
```
- Local: AsyncStorage keys `cardex.users`, `cardex.session`, `cardex.sightings.<userId>`. Senha guardada como SHA-256 (`expo-crypto`), e-mail normalizado (trim + minúsculas). IDs com `Crypto.randomUUID()`. Foto copiada para `<documentDirectory>/sightings/<id>.jpg` depois de `preparePhoto`, usando a API do expo-file-system da versão instalada (a API mudou entre SDKs; confira a documentação do SDK em uso).

- [ ] **Step 1: Testes que falham**
```ts
test('computeResize 4000x3000 → 1600x1200', () => expect(computeResize(4000, 3000)).toEqual({ width: 1600, height: 1200 }));
test('computeResize retrato 3000x4000 → 1200x1600', ...)
test('computeResize 1200x900 → null', () => expect(computeResize(1200, 900)).toBeNull());
test('signUp + signIn + sessão persistida', ...)
test('e-mail inválido → invalid_email', ...)
test('senha de 5 caracteres → weak_password', ...)
test('e-mail repetido (caixa diferente) → email_taken', ...)
test('senha errada → invalid_credentials', ...)
test('signOut → getCurrentUser null', ...)
test('add + list: mais recente primeiro, isolado por usuário', ...)   // mock de preparePhoto e da cópia de arquivo
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar (`preparePhoto` usa a API do expo-image-manipulator da versão instalada + `computeResize`). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: local auth and sightings repository behind interfaces`.

### Task 5: Tema e componentes base

**Files:**
- Create: `src/theme/tokens.ts`, `src/theme/fonts.ts`, `src/components/Screen.tsx`, `Button.tsx`, `TextField.tsx`, `RarityBadge.tsx`, `ProgressRow.tsx`
- Test: `src/components/components.test.tsx`

**Interfaces:**
- Produces: `tokens` (`colors.bg '#000000'`, `colors.text '#FFFFFF'`, `colors.muted '#7A7A7A'`, `colors.line '#FFFFFF'`, `border 1`, espaçamentos 4/8/12/16/24/32, `radius 0`); `useAppFonts(): boolean`; `<Button label onPress disabled? loading? variant?: 'solid'|'outline'>`; `<TextField label value onChangeText secureTextEntry? error?>`; `<RarityBadge rarity>` (nome em caixa alta com a cor da raridade; mítico em degradê); `<ProgressRow title progress: Progress onPress>` (usa `formatProgress`, barra branca sobre cinza).

- [ ] **Step 1:** Testes: `RarityBadge` mostra "LENDÁRIO"; `ProgressRow` mostra "12 / 48" e "—" para total 0; `Button` com `loading` não chama `onPress`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar no estilo do spec 6.4. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: theme tokens and base components`.

### Task 6: Tinta suminagashi

**Files:**
- Create: `src/ink/inkDots.ts`, `src/ink/Suminagashi.tsx`
- Test: `src/ink/inkDots.test.ts`

**Interfaces:**
- Consumes: `rarityMeta` (Task 2).
- Produces:
```ts
export interface InkDot { ring: number; angle: number; radius: number; size: number; colorIndex: number }
export function generateInkDots(opts: { intensity: number; colorCount: number; seed: number }): InkDot[];
export function inkSpeed(intensity: number): number; // 0.2 + intensity * 0.8
export function Suminagashi(props: { rarity: Rarity; width: number; height: number; animated: boolean; seed?: number }): JSX.Element;
```
- Quantidade de pontos: `Math.round(40 + intensity * 260)`; anéis: `Math.round(3 + intensity * 7)`; aleatoriedade com PRNG determinístico por `seed` (ex.: mulberry32). `colorIndex` alterna por anel quando `colorCount > 1`.

- [ ] **Step 1: Testes que falham**
```ts
test('mesmo seed → mesmos pontos', ...)
test('mais intensidade → mais pontos', () => expect(generateInkDots({ intensity: 1, colorCount: 1, seed: 1 }).length).toBeGreaterThan(generateInkDots({ intensity: 0.15, colorCount: 1, seed: 1 }).length));
test('quantidade exata para 0.15 → 79', ...)
test('mítico usa as 4 cores', ...)
test('inkSpeed(0.5) → 0.6', ...)
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar `inkDots.ts`; `Suminagashi.tsx` desenha os pontos com Skia, anéis expandindo/ondulando com um relógio do Reanimated escalado por `inkSpeed`; `animated=false` desenha estático. **Step 4:** Run → PASS.
- [ ] **Step 5:** Verificação manual: tela temporária com as 6 raridades lado a lado no Expo Go; confirmar que a intensidade cresce de Comum a Mítico.
- [ ] **Step 6:** Commit `feat: suminagashi ink component`.

### Task 7: Autenticação e navegação

**Files:**
- Create: `src/state/AuthContext.tsx`, `app/_layout.tsx` (substitui o temporário), `app/(auth)/login.tsx`, `app/(tabs)/_layout.tsx`
- Delete: `app/index.tsx` temporário
- Test: `__tests__/screens/login.test.tsx` (testes de tela ficam fora de `app/`, porque o expo-router trata todo arquivo de `app/` como rota)

**Interfaces:**
- Consumes: `useServices` (Task 4), componentes (Task 5).
- Produces: `AuthProvider`, `useAuth(): { user: User | null; loading: boolean; signIn; signUp; signOut }`. Root layout: carrega fontes, `ServicesProvider` → `AuthProvider`; sem usuário redireciona para `/(auth)/login`, com usuário para `/(tabs)`. Tabs: Cardex · Capturar (central) · Perfil.
- Mensagens: `invalid_email` → "E-mail inválido." · `weak_password` → "A senha precisa ter pelo menos 6 caracteres." · `email_taken` → "Já existe uma conta com esse e-mail." · `invalid_credentials` → "E-mail ou senha incorretos."

- [ ] **Step 1:** Testes (com `ServicesProvider` e serviços falsos): alternar para "Criar conta" e cadastrar chama `signUp`; erro `weak_password` mostra a mensagem exata; o botão fica desabilitado enquanto envia.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS.
- [ ] **Step 5:** Manual: criar conta, fechar o Expo Go, reabrir → continua logado.
- [ ] **Step 6:** Commit `feat: auth flow and tab navigation`.

### Task 8: Captura e registro

**Files:**
- Create: `src/state/SightingsContext.tsx`, `app/(tabs)/capture.tsx`, `app/camera.tsx`, `app/register.tsx`
- Test: `__tests__/screens/register.test.tsx`, `__tests__/screens/capture.test.tsx`

**Interfaces:**
- Consumes: `searchGenerations` (Task 2), `SightingsRepository` (Task 4), `useAuth` (Task 7).
- Produces: `SightingsProvider`, `useSightings(): { sightings: Sighting[]; loading: boolean; add(input: NewSighting): Promise<Sighting>; reload(): Promise<void> }`. Rota `register` recebe params `photoUri: string`, `source: 'camera' | 'gallery'`.
- Capturar: botões "Câmera" e "Galeria". Galeria usa `expo-image-picker`; câmera abre `app/camera.tsx` (`CameraView`, botão disparador). Cancelar → continua em Capturar. Permissão negada → texto "Permita o acesso à câmera nos Ajustes para fotografar carros." (ou "…à galeria…") + botão "Abrir Ajustes" (`Linking.openSettings()`).
- Registrar: foto no topo, campo de busca, lista de resultados (marca · modelo · geração + `RarityBadge`), selecionar → botão "Registrar". Opção "Não está na lista" → campo "Nome do carro" (obrigatório) → salva com `generationId: null`. Depois de salvar, navega para o card (ou para o Perfil, se fora do catálogo).

- [ ] **Step 1:** Testes: registrar uma geração chama `add` uma vez com `generationId` e `source` corretos; **toque duplo** em "Registrar" → `add` chamado 1 vez; fora do catálogo exige nome; cancelar o picker (`canceled: true`) não navega; permissão negada mostra a mensagem exata.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS.
- [ ] **Step 5:** Manual no iPhone: câmera e galeria, negar a permissão uma vez e ver a mensagem.
- [ ] **Step 6:** Commit `feat: capture and register flow`.

### Task 9: Cardex, card e perfil

**Files:**
- Create: `app/(tabs)/index.tsx`, `app/brand/[id].tsx`, `app/collection/[id].tsx`, `app/card/[generationId].tsx`, `app/(tabs)/profile.tsx`, `src/components/GenerationTile.tsx`
- Test: `__tests__/screens/cardex.test.tsx`, `__tests__/screens/card.test.tsx`, `__tests__/screens/profile.test.tsx`

**Interfaces:**
- Consumes: Tasks 2, 3, 5, 6, 8.
- Produces: `<GenerationTile generation captured animated onPress>` (capturado: miniatura da foto mais recente + tinta da raridade; não capturado: "???" em cinza, sem tinta e sem cor).
- Cardex: abas "Marcas" / "Coleções" com `ProgressRow` (progresso via `progressFor`). Marca/Coleção: seções por modelo, grade de `GenerationTile`; `animated` só para itens visíveis (`onViewableItemsChanged`). Card: `Suminagashi` em volta da foto, nome, anos, `RarityBadge`, ficha (só os campos presentes), curiosidade, "Visto Nx", lista de capturas; geração inexistente → "Carro não encontrado no catálogo". Perfil: e-mail, total, mais rara, lista "Fora do catálogo", botão "Sair".

- [ ] **Step 1:** Testes: com 1 captura de Porsche, a aba Marcas mostra "1 / <total da Porsche no fixture>"; o card de uma geração capturada 3x mostra "Visto 3x"; um card com id inexistente mostra "Carro não encontrado no catálogo"; o Perfil lista a captura fora do catálogo e mostra o total.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: cardex, card and profile screens`.

### Task 10: Verificação final no iPhone

- [ ] **Step 1:** Run `npm test` → todos passam; `npx tsc --noEmit` → sem erros.
- [ ] **Step 2:** No Expo Go do iPhone, percorrer os 7 critérios de "Pronto quando" (spec 6.6) e anotar o resultado de cada um.
- [ ] **Step 3:** Remover telas temporárias de teste (Task 6, Step 5) e commit `chore: phase 1 complete`.
- [ ] **Step 4:** Mostrar ao Gabriel a lista dos critérios com o resultado de cada um e perguntar as fontes do portfólio, se ainda estiverem provisórias.
