# Cardex — contexto do projeto para o Claude Code

App pessoal do Gabriel: uma "Pokédex de carros" para car spotting. Você fotografa um carro esportivo, escolhe o modelo no catálogo e ele entra na **Cardex** com uma raridade. O app mostra o progresso por **marca** e por **coleção**. Não vai ser lançado nas lojas: é um projeto pessoal e de portfólio.

## Leia antes de qualquer coisa
1. `docs/superpowers/specs/2026-12-03-cardex-design.md`: o documento de design (fonte da verdade).
2. `docs/historico-decisoes.md`: o resumo da conversa de brainstorming em que tudo foi decidido, com o porquê de cada escolha.
3. O plano da fase atual em `docs/superpowers/plans/`.

## Fases (as três aprovadas)
1. **App.** Design, login e todas as funcionalidades, com dados locais. Plano: `docs/superpowers/plans/2026-12-03-cardex-fase-1-app.md`.
2. **Supabase.** Login real e coleção na nuvem, ainda sem o catálogo real de carros. Plano: `docs/superpowers/plans/2026-12-06-cardex-fase-2-supabase.md`.
3. **Catálogo.** JSON dos carros esportivos, montado **junto com o Gabriel** (o Claude rascunha e ele revisa). Plano: `docs/superpowers/plans/2026-12-06-cardex-fase-3-catalogo.md`.

**Onde paramos (2026-12-09):** as três fases estão aprovadas (a Fase 3 em 2026-12-08). A **revisão de UI/UX** (spec, seção 11; plano `docs/superpowers/plans/2026-12-09-cardex-revisao-de-ui-ux.md`) está toda no app: as seis etapas (tela inicial, aba Coleção, perfil, Liquid Glass, mostruário e modo claro) e os dezessete pedidos seguintes do Gabriel (spec, 11.2, itens 7 a 23). Ela ainda não foi aprovada: falta o critério 5 de 11.6, o Gabriel conferir no iPhone. Até agora, ele confirmou no iPhone deletar captura, a showroom, a tela inicial sem rolar e a ordem sorteada da cena. A seção "Estado" do plano tem cada commit e o que um próximo trabalho precisa saber de cada parte.

O catálogo tem **772 versões em 61 marcas e 16 coleções**. Em 2026-12-09 entraram 46 marcas novas, em 7 lotes (item 22), e as 15 antigas passaram de 770 para 393 cards pela regra de poucas variações (item 23). Pela regra, cada carro, ou cada geração fácil de reconhecer, tem um card. Só se separa uma variação para carro de corrida e de rua, carroceria própria ou outro carro com o mesmo nome décadas depois. Edita-se em `catalogo/*.csv` (guia em `catalogo/LEIA-ME.md`) e importa-se com `npm run catalog:import`. Para testar no iPhone: `npx expo start` nesta pasta e escanear o QR com a Câmera (ou digitar `exp://<IP do PC>:8081` no Expo Go).

O que um próximo trabalho precisa saber do catálogo:
- **Todo o catálogo é rascunho do Claude, feito de memória.** Na Fase 3, o Gabriel disse que revisou os quatro lotes, mas nenhum CSV mudou. As 46 marcas novas e as versões juntadas foram feitas com ele longe do PC e não passaram pela aprovação dele. Números, datas, raridades e curiosidades podem estar errados; corrigir é editar o CSV e importar. A lista do que conferir em cada marca está em `C:\Users\Usuario\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_020adcce-a5a9-479d-b1f1-e4967cab0015\marcas-novas-cardex.md`. Fica fora do git; se sumir, as escolhas principais estão no spec, seção 8.
- **Juntar versões não perde captura.** O ID da versão que sai vai para a coluna `IDs antigos` da versão que fica. O app troca o ID ao ler as capturas e a showroom (`currentGenerationId` em `src/catalog/catalog.ts`), e o banco continua com o ID antigo. Conferido em 2026-12-09: os 770 IDs do catálogo de 2026-12-08 existem hoje como ID ou como ID antigo. A busca também acha o card pelos IDs dele e das versões juntadas nele (`matchGeneration`), depois dos que casam pelo nome.
- **As capturas na nuvem não foram conferidas.** Ninguém rodou `select distinct generation_id from public.sightings order by 1;` no SQL editor do painel do Supabase (conta modkii). Dá para rodar pelo navegador do app com o Gabriel logado, como foi feito com a migration de deletar em 2026-12-09. Não use o conector do Supabase: ele é da conta ugguito.
- **O salvar do Excel de verdade nunca foi testado**, só arquivos no formato que ele grava. A primeira edição real do Gabriel é o teste; um problema de formato aparece como erro com arquivo e linha, sem estragar os dados.
- **O importador para, sem gravar nada,** nestes casos:
  - um erro, que ele mostra com arquivo e linha;
  - um arquivo de marca que falta, sobra ou se repete;
  - uma planilha `.xlsx` na pasta;
  - uma versão que sairia do catálogo sem estar em `IDs antigos` de outra;
  - um ID antigo que ainda é ID de uma versão ou que aparece em duas.

  Para tirar uma versão de propósito: `npm run catalog:import:remove`.
- **Escolhas do rascunho que o Gabriel não comentou:**
  - Fórmula 1 fica de fora.
  - SUVs e picapes: nas 46 marcas novas entram as versões de alto desempenho (Trackhawk, TRX), mas nas 15 antigas continuam de fora. Essa diferença precisa de uma decisão dele.
  - Sedãs e peruas só nas marcas alemãs (M3, M5, RS6, C 63...).
  - Chery, JAC, Dacia, Jeep, RAM, Hummer, Rolls-Royce, BYD e DS têm os carros mais marcantes de cada uma, porque o importador recusa marca sem versões.
  - Carros de outra marca do mesmo grupo, com aviso na coluna Observações: Lancia na Fiat (Stratos, 037, Delta S4 e Integrale), Shelby Cobra na Ford, Datsun 240Z na Nissan e Mercedes-Benz antigos na Mercedes-AMG. O Lexus LFA saiu da Toyota e foi para a Lexus.
  - Três clássicos brasileiros: Opala SS, Maverick GT e Escort XR3.
  - O card juntado fica com a raridade da versão mais comum e com a soma das unidades.
  - Por raridade, Raro é a maior faixa (208 de 772) e Lendário a menor (81); Mítico tem 188.
  - As coleções dos anos 1900, 20, 30 e 40 têm de 1 a 8 carros.
  - Os 27 "Ícones dos pôsteres" são palpite do Claude.
- **Pendências conhecidas, sem correção:**
  - Na tela de registro, a busca ainda é a antiga (`searchGenerations`). Ela corta em 30 resultados sem avisar e mostra rótulos como "Ferrari · F40 · F40". A busca da aba Coleção já é a nova (`src/catalog/search.ts`). Os nomes longos cortados nos cards não foram conferidos depois da revisão.
  - No importador:
    - uma aspa aberta sem fechar engole linhas;
    - um nome que o Excel transformou em data ("01/mai") é aceito;
    - não há faixa de valores plausíveis;
    - uma quebra de linha dentro de célula é guardada crua;
    - se `Colecoes.csv` for apagado, as coleções antigas ficam, sem aviso;
    - um JSON corrompido estoura com stack trace, e a gravação não é atômica;
    - restam sobras do Google Sheets (abas em JSON, a palavra "aba" nas mensagens);
    - o comando não mostra o que mudou em cada marca.
  - Nos testes, o de "toda década que tem versões tem a sua coleção" (`catalog.test.ts`) prende uma escolha do Gabriel: apagar uma coleção de década, ou pôr um carro de uma década nova sem linha em `Colecoes.csv`, deixa o `npm test` vermelho. E o teste "gt3 rs" do catálogo real passa com qualquer versão da Porsche.
- **A tinta do card aberto some às vezes**, sem causa achada (detalhes no plano). O arquivo `src/ink/InkField.tsx` tem um teste temporário, sem commit: tire o teste antes de qualquer commit desse arquivo.

A identificação automática por IA foi **descartada** em 2026-12-04: fotos de spotting nem sempre são nítidas e ela erraria muito. O registro é sempre manual (spec, seção 9).

Próximo: o Gabriel conferir a revisão de UI/UX no iPhone e aprová-la, e revisar o catálogo novo. Depois: conquistas, XP, desafios semanais, compartilhar card como imagem, comparar dois carros, mapa e animação de revelação (spec, seção 5; o tema claro já entrou na revisão). Cada um começa combinando com o Gabriel o que muda (skill `superpowers:brainstorming`) e com uma seção no spec antes do plano.

Ao terminar uma fase, mostre ao Gabriel o resultado dos critérios de "pronto" e espere a aprovação dele. Para a fase seguinte, escreva um plano novo com a skill `superpowers:writing-plans`, a partir do spec.

## Regras que não mudam
- **Custo zero.** Nada de serviço pago, conta Apple paga ou recarga automática de créditos.
- **Tudo nas contas modkii.** O código fica no GitHub `Modkii/cardex` e o Supabase na organização "modkii's projects" (a URL do projeto está no `.env`). Nunca crie nada na conta ugguito ("ugguito's Org"): lá só ficou, pausado, o projeto criado por engano em 2026-12-06. Antes de criar qualquer coisa com um conector ou uma CLI, confira em qual conta e organização ele está; se não for modkii, use o painel logado na modkii ou pergunte ao Gabriel.
- **Expo Go no iPhone** é o alvo. Use só bibliotecas incluídas no Expo Go, instaladas com `npx expo install`. Se algo exigir um development build (Mac/Xcode), **pare e pergunte**.
- **TypeScript strict** e **TDD** nas regras de negócio (catálogo, coleções, progresso, tinta, dados).
- Textos do app em **português do Brasil**.
- As telas falam com os dados só por `AuthService` e `SightingsRepository`, por meio do `ServicesProvider`. A Fase 2 troca as implementações, não as telas.
- Commits pequenos e frequentes.

## Design: igual ao portfólio do Gabriel
- **Preto e branco, minimalista, perto do Liquid Glass da Apple.** O Gabriel pediu isso em 2026-12-09 (spec, seção 11), no lugar da regra antiga de bordas retas e grade visível: cantos levemente arredondados, superfícies translúcidas com desfoque, linhas curtas e discretas, tipografia mono forte, sem sombras. Dois temas: escuro (padrão; fundo `#000000`, texto `#FFFFFF`) e claro (fundo `#FFFFFF`, texto cinza-escuro, tinta em cinza).
- **A cor aparece só na raridade.** Cada raridade tem uma cor e uma **tinta suminagashi feita de pontos** nessa cor, em volta do card. É a mesma ideia das animações de tinta em pontos do portfólio. Se o código do portfólio estiver acessível, reaproveite o algoritmo e as fontes de lá.
- **Fontes:** pergunte ao Gabriel quais são as do portfólio. Até ele responder, use Space Grotesk + JetBrains Mono.
- Raridades, cores e intensidades estão no spec (seção 6.4). Os nomes são: Comum, Raro, Épico, Lendário, Exótico e Mítico.

## Decisões tomadas na Fase 3 (2026-12-06)
- O progresso conta **versões**: cada versão é um card. No código e no banco a entrada continua se chamando `Generation`/`generation_id`. Desde 2026-12-09 (spec, 11.2, item 23), uma versão é um carro ou uma geração fácil de reconhecer: o 992 é um card só, com Turbo S, GT3, GT3 RS e Dakar dentro, e o 911 de corrida é outro.
- Os nomes e as cores das 6 raridades ficam como estão.
- O catálogo é editado pelo Gabriel em arquivos CSV na pasta `catalogo/` (abre no Excel; guia em `catalogo/LEIA-ME.md`) e importado com `npm run catalog:import`. Detalhes no spec, seção 8. **Decidido em 2026-12-08:** sem Google Sheets, porque o conector do Google do Claude está na conta "Hugo coelho", que não é modkii, e não dá para trocar a conta só num chat. Não crie nada no Google Drive por esse conector.
- Não rode `npx expo lint`: o projeto não tem ESLint instalado e o comando instala o ESLint sozinho (biblioteca nova, que a Fase 3 não permite).
