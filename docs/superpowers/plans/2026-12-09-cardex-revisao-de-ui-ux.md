# Revisão de UI/UX do Cardex — plano de implementação

**Objetivo:** aplicar as seis etapas da seção 11 do spec, em ordem, sem quebrar o que já funciona.

**Arquitetura:** um tema (`src/theme/theme.tsx`) que todo componente lê por `useTheme()`; superfícies de vidro num componente só (`Glass`); um painel de baixo (`Sheet`) reaproveitado na captura e na foto de perfil; a tinta do portfólio (`src/ink/inkShader.ts`) reaproveitada nos fundos.

**Stack:** Expo SDK 58, expo-router, Skia 2.14, Reanimated 4.7, `expo-blur` (nova, incluída no Expo Go), AsyncStorage.

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md`, seção 11.

## Restrições globais
- Custo zero; nada fora das contas modkii; nenhuma migration nova no Supabase.
- Só bibliotecas incluídas no Expo Go, instaladas com `npx expo install`.
- TypeScript strict; TDD nas regras (busca, foto de perfil, tema, ciclo do mostruário); textos em pt-BR.
- As telas falam com os dados só pelo `ServicesProvider`.
- Não rodar `npx expo lint`. Não subir outro servidor do Expo.
- Um commit por etapa (ou menor), como Gabriel, sem linha de coautoria.

## Foco da revisão
1. Permissão de câmera ou galeria negada dentro do painel: mensagem e "Abrir Ajustes" continuam.
2. Toque no mostruário logo antes de uma troca automática: não pode trocar duas vezes seguidas nem travar.
3. Busca com acento, caixa alta e termo que é pedaço de outra palavra ("rs" dentro de "Porsche").
4. Foto de perfil que falha ao salvar ou ao carregar: o perfil continua utilizável e avisa.
5. Preferência de tema corrompida no AsyncStorage: cai no escuro.

## Tarefas
### 0. Base do tema (sem mudança visível)
- Criar `src/theme/theme.tsx`: `Theme`, `themes.dark`, `ThemeProvider`, `useTheme()`, `themedStyles(factory)`.
- Teste: `useTheme()` sem provider devolve o escuro.

### 1. Tela inicial: CAPTURAR e badges
- Criar `src/capture/useCapture.ts` (câmera e galeria, com as mensagens de permissão), `src/components/Sheet.tsx`, `src/capture/CaptureSheet.tsx`, `src/components/BadgeSlots.tsx`.
- Modificar `src/app/(tabs)/index.tsx`, `src/app/camera.tsx` (import das mensagens).
- Testes: `__tests__/screens/capture.test.tsx` passa a testar o painel; `cardex.test.tsx` ganha "CAPTURAR abre o painel", "um espaço de badge por coleção, nenhum conquistado" e perde o teste da frase.

### 2. Aba Coleção
- Criar `src/catalog/search.ts` (+ teste): `searchCatalog(catalog, query, limit)` devolve `{ brands, generations, truncated }`, ordenado por relevância.
- Criar `src/app/(tabs)/catalog.tsx`, `src/components/CatalogCard.tsx`, `src/components/Segmented.tsx`; apagar `src/app/(tabs)/capture.tsx`; `_layout.tsx` troca a aba.
- Teste: `__tests__/screens/catalog.test.tsx` (grade de marcas, grade de coleções, os três estados da busca, navegação).

### 3. Perfil
- Criar `src/data/ProfilePhotoStore.ts`, `src/data/local/LocalProfilePhotoStore.ts`, `src/data/supabase/SupabaseProfilePhotoStore.ts` (+ testes), `src/state/useProfilePhoto.ts`, `src/components/Avatar.tsx`.
- Modificar `src/data/services.tsx`, `src/test/providers.tsx`, `src/app/(tabs)/profile.tsx`.
- Testes: `profile.test.tsx` mantém os atuais e ganha adicionar, trocar, remover e falha ao salvar.

### 4. Liquid Glass
- `npx expo install expo-blur`; criar `src/components/Glass.tsx`, `src/components/Divider.tsx`, `src/components/TabBar.tsx`, `src/ink/InkBackdrop.tsx`.
- Migrar todos os componentes e telas para `useTheme()`/`themedStyles`; `tokens.colors` deixa de existir.
- Cantos, superfícies, divisórias curtas, barra de abas flutuante; `InkBackdrop` no Perfil e na Coleção.
- Testes: mock do `expo-blur` em `jest.setup.ts`; a suíte inteira continua passando.

### 5. Mostruário
- `groundShader.ts` sem estrelas e com fundo transparente; tinta do portfólio no céu da cena.
- `vehicles.ts`: `positionLabel` sem "toque". `DotScene.tsx`: troca automática a cada 7 s com a cena visível.
- Testes: rótulo "1 / 2"; com temporizador falso, a cena troca sozinha; não troca fora de foco nem com "reduzir movimento".

### 6. Modo claro
- `themes.light`, preferência salva (`cardex.theme`), seletor "Aparência" no Perfil.
- Cores do Skia pelo tema (pontos, silhueta, chão, tinta dos fundos); `StatusBar` e fundos dos navegadores.
- Testes: provider lê e grava a preferência; valor inválido cai no escuro; o seletor troca o tema.

### 7. Revisão
- `npx jest`, `npx tsc --noEmit`, pacote do iOS pelo servidor aberto; conferir os dez pontos da "Etapa final" do pedido; atualizar `CLAUDE.md` (regra de design) e as notas compartilhadas.
