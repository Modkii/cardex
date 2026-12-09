# Revisão de UI/UX do Cardex — plano de implementação

**Objetivo:** aplicar as seis etapas da seção 11 do spec, em ordem, sem quebrar o que já funciona.

**Arquitetura:** um tema (`src/theme/theme.tsx`) que todo componente lê por `useTheme()`; superfícies de vidro num componente só (`Glass`); um painel de baixo (`Sheet`) reaproveitado na captura e na foto de perfil; a tinta do portfólio nos fundos, simulada no computador e gravada em chapas (`scripts/ink/`, `src/ink/plates/`).

**Stack:** Expo SDK 58, expo-router, Skia 2.14, Reanimated 4.7, `expo-blur` (nova, incluída no Expo Go), AsyncStorage.

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md`, seção 11.

## Estado (2026-12-09): as seis etapas e os dezessete pedidos seguintes estão no app; falta o Gabriel conferir no iPhone
Commits, um ou dois por etapa: `f77be7f` (tema), `a89b435` (tela inicial), `9437c4d` (aba Coleção), `f4edfe1` (perfil), `829ff09` e `d15c627` (Liquid Glass e tinta de fundo), `28a8dd8` (mostruário), `cfc339d` (modo claro). Depois, a pedido do Gabriel (spec, 11.2, itens 7 e 8): `d483018` (deslizar entre as abas) e `ee7f2ee`, `63abe93`, `ac20f1e`, `d830a2c` (tinta ao vivo na tela Cardex, no lugar do céu e dos anéis do chão); (item 9) `55b9a35` e `8613a2d` (animação da troca de aba, com a página seguindo o dedo); (item 10) `2b7305e` e `ef4cc60` (app mais limpo: tinta só no mostruário, começando depois do carro); (item 11) `8369d19`, `4d0422b`, `3d41cfa` e `c9c1e4c` (doze carros novos no mostruário); e (item 12) `0a350ab` (pontos soltos na troca) e `5cf936e` (tinta do mostruário balançando mais).

O que um próximo trabalho precisa saber:
- **Nada disso foi visto num iPhone.** Foi conferido com `npx jest`, `npx tsc --noEmit`, o bundle do Metro e um quadro parado da cena desenhado no CanvasKit. Espaçamento, desfoque, contraste e desempenho dependem do olho do Gabriel.
- **Cor só pelo tema:** `useTheme()` e `themedStyles()`, de `src/theme/theme.tsx`. O `tokens.ts` ficou só com medidas e tipografia.
- **O vidro** é `src/components/Glass.tsx` (`expo-blur` com um véu por cima). Trocar pelo `expo-glass-effect` (iOS 26) é mexer só nesse arquivo.
- **Sem tinta de fundo nas abas** (item 10, o Gabriel pediu o app mais limpo): a tinta só existe no carro do mostruário e nos cards (raridades). As insígnias saíram da tela Cardex (item 18 do spec: a showroom ficou no lugar delas). As chapas saem de `npm run ink:build`, que roda no Node o motor de partículas do portfólio reescrito em `scripts/ink/` (alguns minutos para as treze; `npm run ink:build -- mostruario` refaz só a citada). Para mudar a composição do mostruário ou de uma raridade, troque a semente em `scripts/ink/plateSpecs.ts` e gere de novo.
- **A tinta do mostruário é ao vivo** (`src/ink/LiveInkBackdrop.tsx`, na caixa da cena, atrás do carro, rolando com a página): a chapa `mostruario` para quando as gotas da corrente já abriram, e o app abre a gota principal atrás do carro e continua a simulação (`liveInk.ts`, na thread do JavaScript, só enquanto a água se mexe; `liveLoop.ts` marca os passos, `liveRaster.ts` desenha cada quadro numa imagem de um canal). Toque na cena e rolagem mexem na água (`liveGestures.ts`). Assentada, ela balança mais longe e 8 vezes mais rápido que a do portfólio (`showcaseSway` em `plate.ts`, item 12): com o balanço do portfólio ela parecia parada. **A água só começa depois do primeiro quadro do carro** (`onShown` da `DotScene`): o Gabriel viu o carro demorar a aparecer quando a tinta cobria a tela inteira (40% do JavaScript ocupado nos primeiros 3 s, medido no Node sem JIT; na caixa da cena, 12%). Não reproduzido no iPhone: o servidor do Expo recusa a conexão de depuração sem autorização. Se ainda demorar, o próximo suspeito é a montagem da própria cena (spec, 11.5).
- **A tinta dos cards** (`src/ink/Suminagashi.tsx`, regras em `src/ink/cardInk.ts`) também é uma chapa desde 2026-12-09 (o Gabriel respondeu "Nos cards também"): uma composição por raridade em dois tamanhos (quadro da grade e card aberto), nas cores da raridade, virada de um jeito em cada card. O Mítico tem quatro gotas, uma por cor. **A tinta do card não abre mais ao entrar na tela**; aparece marmorizada e só balança. O shader antigo dos anéis (`inkShader.ts`) foi removido. O chão de anéis do mostruário e o céu foram removidos quando o Gabriel pediu a tinta ao vivo, com mais tinta espalhada pela aba.
- **Deslizar entre as abas:** `src/navigation/TabSwipe.tsx` em volta das abas, regras em `swipeRule.ts` (56 pontos ou um arremesso; arrasto vertical continua rolando). Desde o item 9, a página segue o dedo (`TabPage.tsx`, por dentro do `Screen` com `tabs`, lendo o arrasto de `tabDrag.ts`), a troca do navegador é `forFlow` (`tabFlow.ts`) e uma pílula só desliza na barra (`TabBar.tsx`). Os números (60% do dedo, 7% nas pontas, 22% de entrada, 420 ms) ficam em `FLOW`. O contexto do arrasto fica em `tabDrag.ts` porque o gesto nativo não carrega no Jest: as telas não podem importar `TabSwipe.tsx`. Nunca visto no iPhone.
- **A onda embaixo do carro não volta:** o Gabriel pediu e desistiu em seguida ("nao traga a onda de volta"). O shader antigo está em `git show d830a2c^:src/scene/groundShader.ts`, se um dia ele mudar de ideia.
- **A foto de perfil e o nome na nuvem não foram testados no Supabase real.** A foto usa o bucket `sightings`, em `<usuário>/avatar-<momento>.jpg`, sem migration nova. Desde o item 13 do spec, o caminho da foto (`avatar_path`) e o nome (`name`) ficam nos dados do usuário no Supabase Auth (`user_metadata`); o app acha a foto por esse caminho, e não mais listando a pasta (o Gabriel via a foto sumir ao reabrir o app; causa exata não confirmada). Se a foto não carrega, o perfil avisa. O nome aparece no perfil no lugar do e-mail; o cadastro não pede nome.
- **Logotipos das marcas** (item 14 do spec; as 61 marcas desde o item 22): cinza do tema (`logo`), no cartão de marca da aba Coleção (`src/components/CatalogCard.tsx`). Os originais ficam em `logos/fontes/` (fora do git); `npm run logos:build` gera `assets/logos/` e `src/catalog/brandLogos.ts`. Marca nova sem logotipo não quebra nada: o cartão fica só com o nome.
- **Tela da foto** (item 15 do spec): "Retirar a foto" (câmera) ou "Trocar a foto" (galeria) e "Voltar ao menu", em `src/app/register.tsx`.
- **A tinta do card aberto some às vezes** (itens 15 a 17): o Gabriel viu sumir, depois aparecer "normalmente" e depois sumir de novo, no mesmo dia. A causa não foi achada: a chapa desenhada no CanvasKit com o shader e os uniforms do app sai certa, e nos quadros da grade a tinta aparece. O commit `a78e048` faz uma chapa que falhou tentar de novo (antes, a falha ficava guardada até o app recarregar) e, no Expo Go, escreve na caixa "Tinta: <motivo>" quando falta tinta por falha. Na volta seguinte em que sumiu, o texto não apareceu: a imagem tinha sido desenhada. Um teste temporário, **sem commit**, está em `src/ink/InkField.tsx` (só no card aberto e no Expo Go): uma miniatura da imagem crua no canto, uma moldura branca e o texto "Teste da tinta: <tamanho>, <pixels pintados>". Com ele no lugar, a tinta voltou (imagem de 1242×1242 com 144.561 pixels pintados), o que combina com o padrão visto: aparece logo depois de o app recarregar e some depois. A hipótese de o Skia liberar a imagem quando o card fecha foi descartada: o `Container.native.ts` do Skia só solta a referência da gravação, não a imagem. **Próximo passo:** quando sumir de novo, um print do card aberto com o teste. Se a miniatura também some, o problema é a imagem na GPU. Se só a tinta some, é o shader. Se o texto mostrar erro ao ler, a imagem guardada ficou inválida. Depois, tirar o teste.
- **Deletar foto e foto maior** (itens 16 e 17 do spec; commits `bc06434`, `d449816` e `c7886c7`): no card aberto, tocar na foto ou numa captura da lista abre a foto em tela inteira (`src/components/PhotoViewer.tsx`), com "Deletar foto" e "Fechar"; no fim do card, um botão "Deletar foto" apaga a foto que está no card. Os dois pedem confirmação. Apaga a captura inteira (`remove` no `SightingsRepository` e no `SightingsContext`). **A migration `supabase/migrations/20261209093000_sightings_delete_own.sql` foi rodada no projeto cardex (organização modkii's projects) em 2026-12-09**, pelo SQL editor do painel, no navegador do app, com o Gabriel logado. Conferido depois: `has_table_privilege('authenticated', 'public.sightings', 'DELETE')` dá true, e as políticas da tabela são `sightings_delete_own`, `sightings_insert_own` e `sightings_select_own`. Antes disso, o banco responde 42501 e o app avisa que falta o SQL (`48bf80c`; antes desse commit, o aviso era o de conexão, e o Gabriel viu "Não foi possível deletar a foto"). Depois da migration, o Gabriel apagou uma captura no iPhone, com o Supabase real: "Funcionou".
- **Showroom no lugar dos badges** (item 18 do spec; commits `a0f5476` e `b173aa5`): 15 espaços na tela Cardex com os cards que o usuário escolhe (`src/showroom/`: as regras em `showroom.ts`, a grade em `ShowroomGrid.tsx`, os painéis em `ShowroomSection.tsx`; o estado em `src/state/useShowroom.ts`). Tocar abre o card; segurar troca ou retira; espaço vazio abre a lista dos cards capturados. Fica no serviço `showroom` do `ServicesProvider`: AsyncStorage no modo local e `user_metadata.showroom` no Supabase Auth, sem SQL novo. O Gabriel testou no iPhone, com o Supabase real, em 2026-12-09: "Funcionou". Os badges saíram; não havia regra de conquista. A legenda da cena perdeu o contador "5 / 14" (`853e9bb`).
- **Tela inicial só com o essencial** (item 19 do spec; commit `282e5a0`): cena, CAPTURAR, progresso geral e showroom. A lista de marcas e coleções saiu (fica na aba Coleção), e com ela o `ProgressRow`, que ninguém mais usava. Saiu também a dica embaixo da showroom; segurar para trocar ou retirar não tem mais aviso na tela.
- **Tela inicial sem rolar** (item 20 do spec; commit `e3679b1`): a janela da cena (`sceneWindow`, `src/scene/sceneConfig.ts`) esconde 44 de 330 unidades de céu em cima; CAPTURAR mais junto; `bounce={false}` no `Screen` tira o elástico. No iPhone do Gabriel, ele conferiu em 2026-12-09: "Ficou certo" (pela conta, 13 a 23 pontos de folga). Num de 390 × 844 ainda rolaria 10 pontos. Para subir mais, os botões são `SCENE_CROP_TOP` (até uns 60, o carro mais alto começa em 64) e o `hero` da tela.
- **Cena de pontos:** 14 veículos (item 11: os doze que o Gabriel mandou em 2026-12-09, depois do Jesko e do Bronco). As imagens ficam em `cena/fontes/`, fora do git; gerar com `npm run scene:build`. O Focus RS continua no ciclo esperando imagem. As classes embaixo dos nomes são escolha do Claude (spec, 10.2). Os pontos vão para a thread de UI como Float32Array (um bloco por veículo); o custo de abrir com 14 carros não foi medido no iPhone. A troca solta 150 pontos a mais da borda do carro, que somem antes do fim dela (`sparks.ts`, segundo `Atlas` da `DotScene`; item 12). Se ficar forte ou fraco demais no iPhone, os botões são `SPARK_COUNT`, `SPARK_DISTANCE` e `SPARK_LIFE`. **Worklets sem valor padrão nos parâmetros:** a primeira versão tinha `sparkCount = SPARK_COUNT`, e na thread de UI o padrão é lido antes de as constantes do módulo existirem; tocar no carro derrubava o app (corrigido no commit seguinte). O Jest chama as funções com o escopo do módulo e não pega isso; `src/scene/worklets.test.ts` roda o código que vai para a thread de UI, sozinho, e compara com o JavaScript. Worklet novo da cena entra nesse teste.
- **Ordem sorteada dos carros da cena** (item 21 do spec; commit `3eae1d2`): `shuffledOrder` e `nextInOrder` em `src/scene/vehicles.ts`; a cena (`DotScene.tsx`) guarda a rodada e a posição. Abre num carro sorteado, passa por todos uma vez e sorteia outra rodada sem repetir o último. O Gabriel viu no iPhone em 2026-12-09: "Ficou boa". Nos testes da tela, `shuffledOrder` é trocado pela ordem da lista, para eles continuarem abrindo no Jesko.
- **Tela de registro:** a busca ainda é a antiga (`searchGenerations`), com o corte em 30 sem aviso e rótulos como "Ferrari · F40 · F40". A busca da aba Coleção é a nova (`src/catalog/search.ts`). Desde o item 23, as duas também acham o card pelos IDs dele e das versões juntadas nele (`matchGeneration` em `catalog.ts`), depois dos que casam pelo nome.
- **Mais 46 marcas e menos variações** (itens 22 e 23 do spec; detalhes na seção 8). Commits: `8e014dc` (coluna IDs antigos), os lotes `c99f66e` (6), `6080ee6` (7), `baf26b7` (5), `7359023` (2), `2c68974` (4), `c191f51` (3, com o LFA levado para a Lexus) e `7a02fbe` (1); a busca pelos IDs `8f68310`; e as 15 marcas antigas com menos versões `729c512` (Ferrari), `1503d5b` (Porsche), `708749d` (Nissan, Toyota, Chevrolet, Ford), `46f6631` (Lamborghini, McLaren, Aston Martin, Bugatti, Pagani, Koenigsegg) e `58de8bc` (Mercedes-AMG, BMW M, Audi). Agora são 61 marcas e 772 versões (as 15 antigas passaram de 770 para 393). **Tudo é rascunho do Claude, de memória, feito com o Gabriel longe do PC:** os lotes não passaram pela aprovação dele, e números, datas, raridades e curiosidades precisam da revisão dele. Os pontos a conferir primeiro, lote por lote, estão na nota `marcas-novas-cardex.md` da pasta de notas das sessões. Juntar versões nunca perde captura: o ID que sai vai para a coluna IDs antigos da versão que fica, e o app troca o ID ao ler as capturas e a showroom (o banco continua com o ID antigo). Os 46 logotipos originais estão em `logos/fontes/`, fora do git.
- **Web/desktop:** as grades usam mais colunas em tela larga, mas o app nunca foi rodado na web.
- **O "Onde paramos" do `CLAUDE.md`** foi atualizado em 2026-12-09, depois dos itens 22 e 23: a revisão de UI/UX está no app e falta a conferência do Gabriel no iPhone; o catálogo tem 61 marcas e 772 versões.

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
