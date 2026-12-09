# Nível e XP do Cardex — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** cada versão capturada dá XP pela raridade; o XP dá o nível; o nível e os carros de cada raridade dão a borda de tinta em volta da foto de perfil; o perfil mostra tudo, e o card aberto depois de registrar mostra quanto XP veio.

**Arquitetura:** um módulo puro de regras (`src/progress/level.ts`) e um de textos (`src/progress/levelText.ts`), com TDD, calculados sobre `useCardexData().captured` (versões capturadas, IDs de hoje, cada uma uma vez). Nada muda no Supabase nem no `ServicesProvider`. A borda é o `Suminagashi` da raridade recortado em círculo atrás do `Avatar`. O aviso é calculado na tela de registro, antes de salvar, e vai ao card como parâmetro da rota.

**Stack:** Expo SDK 58, expo-router, Skia 2.14 (pela `Suminagashi`), Jest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md`, seção 12 (com 11.2, item 25, para a regra de contar versões).

## Restrições globais
- Custo zero; nada fora das contas modkii; nenhuma migration nem tabela nova.
- Só bibliotecas incluídas no Expo Go (este plano não instala nenhuma).
- TypeScript strict; TDD nas regras; textos em pt-BR.
- As telas falam com os dados só pelo `ServicesProvider` (aqui, via `useCardexData`).
- XP: Comum 10, Rara 20, Épica 40, Lendária 80, Exótica 160, Mítica 320. Nível *n* com 2 × *n*² XP; começa em 0; sem máximo.
- Bordas: Comum (nível 0, nenhum carro), Rara (11, 5 Raras), Épica (21, 4), Lendária (31, 3), Exótica (41, 2), Mítica (51, 1). Vale a mais alta com as duas condições; só a raridade exata conta.
- Não rodar `npx expo lint`. Não mexer nem fazer commit de `src/ink/InkField.tsx` (teste temporário de outra sessão).
- Commits pequenos, como Gabriel: `git -c user.name=Gabriel -c user.email=91396608+Modkii@users.noreply.github.com commit -m "..." -- <arquivos>`, sem linha de coautor, só com os arquivos da tarefa. Sem push. Sem stash, reset ou troca de branch.

## Foco da revisão
1. Perfil sem foto e com borda: a inicial do nome continua no meio do círculo. Teste na tarefa 3.
2. Foto repetida, captura fora do catálogo e captura de versão removida não dão XP. Teste na tarefa 3.
3. Capturas que não carregaram (ou falharam) na tela de registro: o card abre sem aviso, em vez de anunciar nível errado. Teste na tarefa 4.
4. Limites exatos da curva (241 XP é nível 10, 242 é 11) e raiz quadrada com XP grande. Teste na tarefa 1.
5. Apagar uma captura baixa o nível na hora, no perfil já aberto. Teste na tarefa 3.

---

### Task 1: regras do nível

**Arquivos:**
- Criar: `src/progress/level.ts`
- Teste: `src/progress/level.test.ts`

**Interfaces:**
- Consome: `getGenerationRef(catalog, id)` de `src/catalog/catalog.ts`; `RARITY_ORDER` de `src/domain/rarity.ts`; `Catalog`, `Rarity` de `src/domain/types.ts`.
- Produz:
  ```ts
  export type RarityCounts = Record<Rarity, number>;
  export const XP_BY_RARITY: Record<Rarity, number>;
  export interface BorderRule { rarity: Rarity; minLevel: number; cars: number }
  export const BORDERS: readonly BorderRule[]; // da Comum à Mítica
  export function xpForLevel(level: number): number;          // 2 × level²
  export function levelForXp(xp: number): number;             // maior n com xpForLevel(n) <= xp
  export function rarityCounts(catalog: Catalog, captured: ReadonlySet<string>): RarityCounts;
  export function totalXp(counts: RarityCounts): number;
  export function borderFor(level: number, counts: RarityCounts): Rarity;
  export interface BorderGoal { rarity: Rarity; minLevel: number; levelReached: boolean; have: number; need: number }
  export function borderGoals(level: number, counts: RarityCounts): BorderGoal[];
  export interface LevelSummary { xp: number; level: number; levelStartXp: number; nextLevelXp: number; border: Rarity; goals: BorderGoal[] }
  export function levelSummary(catalog: Catalog, captured: ReadonlySet<string>): LevelSummary;
  export interface CaptureGain { alreadyCaptured: boolean; xp: number; levelBefore: number; levelAfter: number; borderBefore: Rarity; borderAfter: Rarity }
  export function captureGain(catalog: Catalog, captured: ReadonlySet<string>, generationId: string): CaptureGain | null;
  ```

- [ ] **Passo 1: escrever os testes que falham** (`src/progress/level.test.ts`, com `testCatalog` de `src/catalog/fixture.ts` e um `bigCatalog()` local: uma marca, um modelo, 60 versões de cada raridade com IDs `${rarity}-${i}`).

  ```ts
  const zero: RarityCounts = { comum: 0, raro: 0, epico: 0, lendario: 0, exotico: 0, mitico: 0 };
  const counts = (c: Partial<RarityCounts>) => ({ ...zero, ...c });

  test('XP por raridade: cada uma vale o dobro da anterior', () => {
    expect(XP_BY_RARITY).toEqual({ comum: 10, raro: 20, epico: 40, lendario: 80, exotico: 160, mitico: 320 });
  });
  test('o nível n pede 2 × n² XP', () => {
    expect([0, 1, 11, 21, 31, 41, 51].map(xpForLevel)).toEqual([0, 2, 242, 882, 1922, 3362, 5202]);
  });
  test('nível pelo XP, nos limites exatos', () => {
    expect([0, 1, 2, 241, 242, 5201, 5202, 119060].map(levelForXp)).toEqual([0, 0, 1, 10, 11, 50, 51, 243]);
    for (let n = 1; n <= 400; n++) {
      expect(levelForXp(xpForLevel(n))).toBe(n);
      expect(levelForXp(xpForLevel(n) - 1)).toBe(n - 1);
    }
  });
  test('borda Comum sem carro nenhum', () => expect(borderFor(80, zero)).toBe('comum'));
  test('a borda pede o nível e os carros', () => {
    expect(borderFor(11, counts({ raro: 5 }))).toBe('raro');
    expect(borderFor(11, counts({ raro: 4 }))).toBe('comum');
    expect(borderFor(10, counts({ raro: 5 }))).toBe('comum');
  });
  test('o exemplo do Gabriel: no 51, sem os Exóticos, o Mítico libera a Mítica; sem ele, fica a Lendária', () => {
    expect(borderFor(51, counts({ lendario: 3, exotico: 1, mitico: 1 }))).toBe('mitico');
    expect(borderFor(51, counts({ lendario: 3, exotico: 1 }))).toBe('lendario');
  });
  test('um Mítico não conta como Exótico', () => {
    expect(borderFor(45, counts({ raro: 5, epico: 4, mitico: 1 }))).toBe('epico');
  });
  test('o que falta: as bordas acima cuja faixa já chegou, e a próxima pela faixa', () => {
    expect(borderGoals(25, counts({ raro: 5, epico: 2 }))).toEqual([
      { rarity: 'epico', minLevel: 21, levelReached: true, have: 2, need: 4 },
      { rarity: 'lendario', minLevel: 31, levelReached: false, have: 0, need: 3 },
    ]);
    expect(borderGoals(5, zero)).toEqual([{ rarity: 'raro', minLevel: 11, levelReached: false, have: 0, need: 5 }]);
    expect(borderGoals(60, counts({ mitico: 1 }))).toEqual([]);
  });
  test('conta versões por raridade; ID fora do catálogo não entra', () => {
    const captured = new Set(['porsche-911-993', 'lamborghini-diablo-vt', 'porsche-911-992', 'ferrari-laferrari-laferrari', 'nao-existe']);
    expect(rarityCounts(testCatalog, captured)).toEqual(counts({ comum: 1, lendario: 2, mitico: 1 }));
    expect(totalXp(counts({ comum: 1, lendario: 2, mitico: 1 }))).toBe(490);
  });
  test('resumo: XP, nível, começo e fim do nível, borda e o que falta', () => {
    const s = levelSummary(testCatalog, new Set(['porsche-911-993', 'lamborghini-diablo-vt', 'porsche-911-992', 'ferrari-laferrari-laferrari']));
    expect(s).toMatchObject({ xp: 490, level: 15, levelStartXp: 450, nextLevelXp: 512, border: 'comum' });
    expect(s.goals[0]).toEqual({ rarity: 'raro', minLevel: 11, levelReached: true, have: 0, need: 5 });
  });
  test('ganho de uma versão nova', () => {
    expect(captureGain(testCatalog, new Set(), 'porsche-911-993')).toEqual({
      alreadyCaptured: false, xp: 80, levelBefore: 0, levelAfter: 6, borderBefore: 'comum', borderAfter: 'comum',
    });
  });
  test('versão que já estava capturada não dá XP', () => {
    const gain = captureGain(testCatalog, new Set(['porsche-911-993']), 'porsche-911-993');
    expect(gain).toEqual({ alreadyCaptured: true, xp: 0, levelBefore: 6, levelAfter: 6, borderBefore: 'comum', borderAfter: 'comum' });
  });
  test('ID fora do catálogo: sem ganho', () => expect(captureGain(testCatalog, new Set(), 'nao-existe')).toBeNull());
  test('a quinta Rara no nível certo libera a borda Rara', () => {
    const captured = new Set([...range(30).map((i) => `comum-${i}`), ...range(4).map((i) => `raro-${i}`)]); // 380 XP, nível 13
    expect(captureGain(bigCatalog(), captured, 'raro-4')).toEqual({
      alreadyCaptured: false, xp: 20, levelBefore: 13, levelAfter: 14, borderBefore: 'comum', borderAfter: 'raro',
    });
  });
  ```

- [ ] **Passo 2: rodar e ver falhar.** `npx jest src/progress/level.test.ts` → FAIL (módulo `./level` não existe).

- [ ] **Passo 3: implementar `src/progress/level.ts`.** `levelForXp` parte de `Math.floor(Math.sqrt(xp / 2))` e corrige um passo para cima ou para baixo comparando com `xpForLevel` (a raiz em ponto flutuante pode errar por um nos limites). `rarityCounts` lê a raridade por `getGenerationRef` e ignora ID sem versão. `borderFor` percorre `BORDERS` da Mítica para a Comum e devolve a primeira com `level >= minLevel && counts[rarity] >= cars`. `borderGoals` percorre as bordas acima da atual em ordem e para depois da primeira com `minLevel > level`. `captureGain` soma 1 na raridade da versão quando ela não está em `captured`.

- [ ] **Passo 4: rodar e ver passar.** `npx jest src/progress/level.test.ts` → PASS.

- [ ] **Passo 5: commit.** `src/progress/level.ts` e `src/progress/level.test.ts`, mensagem `feat(level): XP by rarity, level curve and level borders (spec 12)`.

### Task 2: textos do nível

**Arquivos:**
- Criar: `src/progress/levelText.ts`
- Teste: `src/progress/levelText.test.ts`

**Interfaces:**
- Consome: `BorderGoal`, `CaptureGain`, `levelForXp`, `xpForLevel` da tarefa 1.
- Produz:
  ```ts
  export function borderName(rarity: Rarity): string;                       // 'Comum', 'Rara', 'Épica', 'Lendária', 'Exótica', 'Mítica'
  export function goalText(goal: BorderGoal): string;
  export function xpBarText(xp: number): { progress: string; remaining: string };
  export function captureNotice(gain: CaptureGain): string;                // linhas separadas por '\n'
  ```

- [ ] **Passo 1: escrever os testes que falham.**

  ```ts
  test('nomes das bordas', () => {
    expect(RARITY_ORDER.map(borderName)).toEqual(['Comum', 'Rara', 'Épica', 'Lendária', 'Exótica', 'Mítica']);
  });
  test('o que falta para uma borda', () => {
    expect(goalText({ rarity: 'epico', minLevel: 21, levelReached: true, have: 2, need: 4 })).toBe('Borda Épica: 2 de 4 Épicas');
    expect(goalText({ rarity: 'lendario', minLevel: 31, levelReached: false, have: 0, need: 3 })).toBe('Borda Lendária: nível 31 e 0 de 3 Lendárias');
    expect(goalText({ rarity: 'mitico', minLevel: 51, levelReached: false, have: 1, need: 1 })).toBe('Borda Mítica: nível 51');
    expect(goalText({ rarity: 'mitico', minLevel: 51, levelReached: true, have: 0, need: 1 })).toBe('Borda Mítica: 0 de 1 Mítica');
  });
  test('barra de XP dentro do nível', () => {
    expect(xpBarText(318)).toEqual({ progress: '30 de 50 XP', remaining: 'faltam 20 para o nível 13' });
    expect(xpBarText(0)).toEqual({ progress: '0 de 2 XP', remaining: 'faltam 2 para o nível 1' });
  });
  test('aviso do card', () => {
    const base = { alreadyCaptured: false, borderBefore: 'comum', borderAfter: 'comum' } as const;
    expect(captureNotice({ ...base, xp: 40, levelBefore: 12, levelAfter: 12 })).toBe('+40 XP · Nível 12');
    expect(captureNotice({ ...base, xp: 80, levelBefore: 0, levelAfter: 6 })).toBe('+80 XP · Subiu para o nível 6');
    expect(captureNotice({ ...base, xp: 20, levelBefore: 13, levelAfter: 14, borderAfter: 'raro' })).toBe('+20 XP · Subiu para o nível 14\nNova borda: Rara');
    expect(captureNotice({ ...base, alreadyCaptured: true, xp: 0, levelBefore: 6, levelAfter: 6 })).toBe('Já estava na sua Cardex: sem XP novo');
  });
  ```

- [ ] **Passo 2: rodar e ver falhar.** `npx jest src/progress/levelText.test.ts` → FAIL.

- [ ] **Passo 3: implementar `src/progress/levelText.ts`.** O plural da raridade é o nome da borda com "s" (Raras, Épicas…), no singular quando `need` é 1.

- [ ] **Passo 4: rodar e ver passar.** `npx jest src/progress/levelText.test.ts` → PASS.

- [ ] **Passo 5: commit.** `src/progress/levelText.ts` e o teste, mensagem `feat(level): level texts in pt-BR`.

### Task 3: nível e borda no perfil

**Arquivos:**
- Criar: `src/state/useLevel.ts`, `src/components/LevelAvatar.tsx`, `src/components/LevelPanel.tsx`
- Modificar: `src/app/(tabs)/profile.tsx` (o `Avatar` do cabeçalho vira `LevelAvatar`; o bloco do nível entra entre a conta e o "Total de capturas", com um `Divider` antes)
- Teste: `__tests__/screens/profile.test.tsx` (novo `describe('ProfileScreen · nível')`)

**Interfaces:**
- Consome: `levelSummary`, `LevelSummary` (tarefa 1); `borderName`, `goalText`, `xpBarText` (tarefa 2); `useCardexData`; `Suminagashi` (`rarity`, `width`, `height`, `animated`, `seed`); `Avatar` (`uri`, `name`, `size`); `useIsFocused` de `expo-router`.
- Produz:
  ```ts
  // src/state/useLevel.ts — null enquanto nada carregou (carregando ou com erro), a mesma regra do total do perfil
  export function useLevel(): LevelSummary | null;
  // src/components/LevelAvatar.tsx — borda null: só o Avatar
  export interface LevelAvatarProps { uri: string | null; name: string; border: Rarity | null; animated: boolean }
  export function LevelAvatar(props: LevelAvatarProps): ReactElement;
  // src/components/LevelPanel.tsx
  export function LevelPanel({ summary }: { summary: LevelSummary | null }): ReactElement;
  ```

- [ ] **Passo 1: escrever os testes que falham** (em `profile.test.tsx`; o `Suminagashi` renderiza uma `View` no Jest, porque o Skia é mock).

  ```ts
  test('sem capturas: nível 0, borda Comum, a barra até o nível 1 e a próxima borda', async () => {
    await renderWithProviders(<ProfileScreen />);
    expect(await screen.findByText('Nível 0')).toBeTruthy();
    expect(screen.getByText('Borda Comum')).toBeTruthy();
    expect(screen.getByText('0 de 2 XP')).toBeTruthy();
    expect(screen.getByText('faltam 2 para o nível 1')).toBeTruthy();
    expect(screen.getByText('Borda Rara: nível 11 e 0 de 5 Raras')).toBeTruthy();
  });
  test('cada versão conta uma vez; foto repetida, fora do catálogo e versão removida não dão XP', async () => {
    const sightings = [
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: null, customName: 'Fusca do vizinho' }),
      makeSighting({ generationId: 'versao-removida' }),
    ];
    await renderWithProviders(<ProfileScreen />, { sightings });
    expect(await screen.findByText('Nível 6')).toBeTruthy(); // 80 XP
    expect(screen.getByText('8 de 26 XP')).toBeTruthy();
  });
  test('a borda fica em volta da foto, sem foto a inicial continua, e o VoiceOver lê o nome da borda', async () => {
    await renderWithProviders(<ProfileScreen />);
    const button = await screen.findByLabelText('Adicionar foto de perfil');
    expect(button.props.accessibilityValue).toEqual({ text: 'Borda Comum' });
    expect(screen.getByTestId('level-ring')).toBeTruthy();
    expect(screen.getByText('G')).toBeTruthy();
  });
  test('carregando: o nível mostra — e não há borda', async () => {
    await renderWithProviders(<ProfileScreen />, { repository: { list: () => new Promise(() => {}) } });
    expect(await screen.findByText('Nível —')).toBeTruthy();
    expect(screen.queryByTestId('level-ring')).toBeNull();
  });
  test('apagar uma captura baixa o nível na hora', async () => {
    const a = makeSighting({ generationId: 'porsche-911-993' });
    const b = makeSighting({ generationId: 'lamborghini-diablo-vt' });
    function WithDelete() {
      const { remove } = useSightings();
      return (<><ProfileScreen /><Pressable accessibilityLabel="apagar b" onPress={() => void remove(b.id)} /></>);
    }
    await renderWithProviders(<WithDelete />, { sightings: [b, a] });
    expect(await screen.findByText('Nível 8')).toBeTruthy(); // 160 XP
    await fireEvent.press(screen.getByLabelText('apagar b'));
    expect(await screen.findByText('Nível 6')).toBeTruthy(); // 80 XP
  });
  ```

- [ ] **Passo 2: rodar e ver falhar.** `npx jest __tests__/screens/profile.test.tsx` → os cinco novos falham; os antigos passam.

- [ ] **Passo 3: implementar.**
  - `useLevel`: `levelSummary(catalog, captured)` em `useMemo`; `null` quando `captured.size === 0 && (loading || error)`.
  - `LevelAvatar`: com borda, um círculo (`testID="level-ring"`, `borderRadius` metade do lado, `overflow: 'hidden'`) com o `Suminagashi` da raridade do tamanho do círculo e `seed` fixo, e o `Avatar` de 72 no meio. O círculo tem `RING_SIZE = 112` (a foto ocupa 64% do lado, perto dos 56% da foto nos quadros da grade; ajustar no iPhone). Sem borda, só o `Avatar`.
  - No perfil, `animated` é `useIsFocused()`, para a tinta não balançar com a aba escondida. O `Pressable` da foto ganha `accessibilityValue={{ text: \`Borda ${borderName(border)}\` }}` quando há resumo.
  - `LevelPanel`: "Nível N" (variant `display`) e "Borda X" (caption); uma barra (trilho `hairline`, preenchimento na cor do texto do tema, `accessibilityRole="progressbar"` com `accessibilityValue` de 0 até o XP do nível); as duas linhas de `xpBarText`; uma linha por `goalText` de cada meta. Com `summary` null, só "Nível —".

- [ ] **Passo 4: rodar e ver passar.** `npx jest __tests__/screens/profile.test.tsx` → PASS (todos).

- [ ] **Passo 5: commit.** Os três arquivos novos, `profile.tsx` e o teste; mensagem `feat(profile): level, XP bar and the level border around the photo`.

### Task 4: aviso de XP no card depois de registrar

**Arquivos:**
- Modificar: `src/app/register.tsx` (calcula o aviso antes de `add` e manda no `router.replace`), `src/app/card/[generationId].tsx` (mostra o aviso no alto e esconde depois de apagar uma captura)
- Teste: `__tests__/screens/register.test.tsx`, `__tests__/screens/card.test.tsx`

**Interfaces:**
- Consome: `captureGain` (tarefa 1), `captureNotice` (tarefa 2), `useCardexData` (`captured`, `loading`, `error`).
- Produz: parâmetro de rota `notice` (string, linhas separadas por `\n`) em `/card/[generationId]`, ausente quando não há aviso.

- [ ] **Passo 1: escrever os testes que falham.**
  - `register.test.tsx`: `renderRegister` ganha um segundo argumento opcional `{ list?: SightingsRepository['list'] }` (padrão: lista vazia).
    - O teste "registrar uma versão…" passa a esperar `params: { generationId: 'porsche-911-993', notice: '+80 XP · Subiu para o nível 6' }`.
    - Novo: `'versão que já estava na Cardex: o aviso diz que não deu XP'`, com `list` devolvendo uma captura do 993 → `notice: 'Já estava na sua Cardex: sem XP novo'`.
    - Novo: `'sem as capturas carregadas, o card abre sem aviso'`, com `list` que rejeita → `params: { generationId: 'porsche-911-993' }`, sem `notice`.
  - `card.test.tsx`:
    - `'o aviso de XP aparece no alto do card'`: `mockParams = { generationId: 'porsche-911-993', notice: '+20 XP · Subiu para o nível 14\nNova borda: Rara' }`, com uma captura do 993 → `getByText('+20 XP · Subiu para o nível 14')` e `getByText('Nova borda: Rara')`.
    - `'sem aviso, o card não fala de XP'`: só `generationId` → `queryByText(/XP/)` é null.
    - `'apagar a captura no card esconde o aviso'`: com o aviso e uma captura, "Deletar foto" no fim do card e "Deletar" na confirmação (o mesmo caminho dos testes de apagar que já existem) → depois de `remove` resolver, `queryByText('+80 XP · Subiu para o nível 6')` é null.

- [ ] **Passo 2: rodar e ver falhar.** `npx jest __tests__/screens/register.test.tsx __tests__/screens/card.test.tsx` → os novos e o alterado falham.

- [ ] **Passo 3: implementar.**
  - `register.tsx`: usa `useCardexData()` no lugar de `useServices()` para ter `catalog`, `captured`, `loading` e `error`. Antes de `add`, com versão do catálogo e `!loading && !error`, `const gain = captureGain(catalog, captured, generationId)`; com `gain`, `params: { generationId, notice: captureNotice(gain) }`; senão, `params: { generationId }`.
  - `card/[generationId].tsx`: lê `notice` de `useLocalSearchParams`; um estado `noticeHidden` vira `true` quando `deleteCapture` dá certo. O aviso fica antes da foto grande, uma linha de texto por linha do parâmetro, numa caixa como as outras de aviso (`surface`, `hairline`, `accessibilityRole="alert"`).

- [ ] **Passo 4: rodar e ver passar.** `npx jest __tests__/screens/register.test.tsx __tests__/screens/card.test.tsx` → PASS.

- [ ] **Passo 5: commit.** `register.tsx`, `card/[generationId].tsx` e os dois testes; mensagem `feat(card): XP notice after registering a capture`.

### Task 5: conferência e registro do estado

**Arquivos:**
- Modificar: este plano (seção "Estado" no fim), `CLAUDE.md` ("Onde paramos" e "Próximo")

- [ ] **Passo 1:** `npx jest` → todos passam. `npx tsc --noEmit` → sem erros.
- [ ] **Passo 2:** escrever a seção "Estado" deste plano: commits de cada tarefa, o que um próximo trabalho precisa saber (borda nunca vista no iPhone; `RING_SIZE` é o botão do tamanho; o XP muda quando a raridade muda no CSV), e o que falta (o Gabriel conferir no iPhone).
- [ ] **Passo 3:** no `CLAUDE.md`, "Onde paramos" ganha uma frase sobre o nível e XP (spec, seção 12; plano `2026-12-09-cardex-nivel-e-xp.md`), à espera da conferência no iPhone, e "Próximo" troca "XP" por "amigos" na lista do que vem depois.
- [ ] **Passo 4: commit.** O plano e o `CLAUDE.md`; mensagem `docs: level and XP built; where we stopped`.
- [ ] **Passo 5:** mostrar ao Gabriel os critérios de 12.6, com o resultado de cada um, e pedir a conferência no iPhone (`npx expo start` nesta pasta).

## Estado (2026-12-09): as quatro tarefas de código estão no app; falta o Gabriel conferir no iPhone
Commits: `08f921b` (regras, `src/progress/level.ts`), `d068f96` (textos, `src/progress/levelText.ts`), `7d8f6b6` (perfil: `useLevel`, `LevelAvatar`, `LevelPanel`), `c7b6ae2` (aviso no card, calculado em `register.tsx`) e `bb47bd4` (correção da revisão final: miolo opaco atrás da foto, para a tinta ficar só em volta quando não há foto). `npx jest` (908 testes, 12 pulados, como antes) e `npx tsc --noEmit` passam.

**Segunda rodada (2026-12-09), depois de o Gabriel ver a primeira:** "deixe mais suminagashis na borda, tembem dificulte um pouco a suibda de nivel"; entre duas curvas, ele escolheu "Começo mais lento" (spec, 12.2, item 7). Commits: `ce7eadb` (spec), `406bf96` (chapas de anel `anelComum`…`anelMitico`, geradas com `npm run ink:build`, e o círculo de 136) e `b061872` (curva 2 × *n*² + 20 × *n*). `npx jest` (937 testes, 12 pulados) e `npx tsc --noEmit` passam. Isso foi feito sem plano novo, direto com TDD, por ser uma rodada de ajuste do que já estava no app.

O que um próximo trabalho precisa saber:
- **A borda nova nunca foi vista num iPhone.** O círculo tem `RING_BOX` (136, com a foto de 72 no meio) em `src/ink/ringInk.ts`; a chapa de anel é feita para esse tamanho, então mudar o círculo pede `npm run ink:build -- anelComum anelRaro anelEpico anelLendario anelExotico anelMitico` (1,5 min). A composição é `scripts/ink/ringChain.ts` (3 gotas perto do centro, 6 numa roda de 330 px, a principal no meio) e os pedidos estão em `ringSpec` (`scripts/ink/plateSpecs.ts`): mais pontos por área que o quadro da raridade, o ponto do card e um gesto só. A Mítica usa a semente 8, não a do card: com a do card, ela mostrava menos tinta que a Exótica. Os testes de `src/ink/plates.test.ts` prendem o que o Gabriel pediu: cada borda com mais de 1,3 vez a tinta à vista da primeira, mais tinta quanto mais rara, e as quatro cores da Mítica no anel. A conferência visual foi numa imagem desenhada no computador, com os pontos das chapas recortados no círculo.
- **A curva** é `xpForLevel` em `src/progress/level.ts` (2 × *n*² + 20 × *n*). Um Lendário sozinho leva ao nível 3; a borda Mítica, no 51, fica a uns 373 carros de rua.
- **O XP muda quando a raridade muda no CSV.** Ele é calculado das capturas a cada vez (`levelSummary` sobre `useCardexData().captured`); nada fica guardado.
- **O aviso do card** vai como parâmetro `notice` da rota (linhas separadas por quebra de linha), calculado antes de salvar. Sem as capturas carregadas, não há aviso. Apagar qualquer captura no card esconde o aviso.
- **O texto do que falta** mostra o progresso também na próxima faixa ("Borda Exótica: nível 41 e 0 de 2 Exóticas"); o exemplo do spec foi ajustado para isso.
- **Amigos, no futuro:** o nível de um amigo sai das capturas dele pela mesma regra, desde que os IDs passem por `withCurrentGenerationIds` antes (um conjunto com o ID antigo e o novo da mesma versão contaria duas vezes).

Pequenos pontos da revisão final que ficaram para depois:
- o cabeçalho do perfil cresce 64 pontos se o perfil abre antes de as capturas carregarem (o avatar de 72 vira o círculo de 136; eram 40 com o círculo de 112);
- depois de uma primeira carga que falhou, uma captura nova faz o nível aparecer só com ela (a mesma regra do "Total de capturas", que já era assim);
- não há teste para o "ainda carregando" da tela de registro (só para a carga que falhou);
- o VoiceOver não anuncia o aviso do card sozinho (como os outros avisos do app);
- a barra de XP tira a largura do resumo e o texto de `xpBarText`.
