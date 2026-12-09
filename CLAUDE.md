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

**Onde paramos (2026-12-08):** as três fases estão aprovadas. A Fase 3 foi aprovada pelo Gabriel em 2026-12-08, depois da revisão final por um revisor independente (nenhum achado crítico; três correções no importador, com testes). O catálogo tem 770 versões em 15 marcas e 15 coleções. Edita-se em `catalogo/*.csv` (guia em `catalogo/LEIA-ME.md`) e importa-se com `npm run catalog:import`. Para testar no iPhone: `npx expo start` nesta pasta e escanear o QR com a Câmera (ou digitar `exp://<IP do PC>:8081` no Expo Go).

O que ficou da Fase 3 e um próximo trabalho precisa saber:
- **Os dados são o rascunho do Claude, feito de memória.** O Gabriel disse que revisou os quatro lotes, mas nenhum CSV mudou. Números e curiosidades podem estar errados; corrigir é editar o CSV e importar.
- **As capturas na nuvem não foram conferidas.** Ninguém rodou `select distinct generation_id from public.sightings order by 1;` no SQL editor do painel do Supabase (conta modkii) para ver se todos os IDs existem no catálogo: o navegador interno do Claude não está logado e o conector do Supabase é da conta ugguito. Os 13 IDs do catálogo antigo continuam no novo, inclusive `lamborghini-huracan-evo`.
- **O salvar do Excel de verdade nunca foi testado**, só arquivos no formato que ele grava. A primeira edição real do Gabriel é o teste; um problema de formato aparece como erro com arquivo e linha, sem estragar os dados.
- **O importador para, sem gravar nada,** quando há erro (com arquivo e linha), quando falta, sobra ou se repete um arquivo de marca, quando há planilha `.xlsx` na pasta e quando uma versão sairia do catálogo. Para tirar uma versão de propósito: `npm run catalog:import:remove`.
- **Escolhas do rascunho que o Gabriel não comentou:** SUVs, picapes e Fórmula 1 de fora; sedãs e peruas só nas marcas alemãs (M3, M5, RS6, C 63...), onde eles são o esportivo da marca; com aviso na coluna Observações, carros de outra marca do mesmo grupo (Lexus LFA em Toyota, Shelby Cobra em Ford, Datsun 240Z em Nissan, Mercedes-Benz antigos em Mercedes-AMG) e três clássicos brasileiros (Opala SS, Maverick GT, Escort XR3). Mítico é a maior faixa (172 de 770) e Comum a menor (51), por causa do guia de raridade do spec. As coleções dos anos 20, 30 e 40 têm 1 a 3 carros, e os 27 "Ícones dos pôsteres" são palpite do Claude.
- **Pendências conhecidas, sem correção** (o Gabriel viu a lista em 2026-12-08):
  - Para a revisão de UI/UX: a busca corta em 30 resultados sem avisar e ordena por pedaço de texto ("gt3 rs" traz todos os GT3 da Porsche); aparecem rótulos como "Ferrari · F40 · F40" e nomes longos cortados nos cards.
  - No catálogo: Mustang e Camaro têm uma linha só por geração comum, sem separar V6, EcoBoost e GT.
  - No importador: aspa aberta sem fechar engole linhas; nome que o Excel transformou em data ("01/mai") é aceito; não há faixa de valores plausíveis; quebra de linha dentro de célula é guardada crua; `Colecoes.csv` apagado mantém as coleções antigas em silêncio; JSON corrompido estoura com stack trace e a gravação não é atômica; restam sobras do Google Sheets (abas em JSON, a palavra "aba" nas mensagens); o comando não mostra o que mudou em cada marca.
  - Nos testes: alguns prendem escolhas do Gabriel (apagar a coleção `anos-20` deixa o `npm test` vermelho; carro de década nova exige linha nova em `Colecoes.csv`); o teste da busca "gt3 rs" passa com qualquer GT3.
  - Desempenho: `getGenerationRef` refaz as 770 referências a cada chamada (perfil e tela de coleção); um Map por ID resolve.

A identificação automática por IA foi **descartada** em 2026-12-04: fotos de spotting nem sempre são nítidas e ela erraria muito. O registro é sempre manual (spec, seção 9).

Próximo: **revisão de UI/UX** (o Gabriel quer várias mudanças na interface e na experiência; ficou de fora das 3 fases de propósito). O spec ainda não tem seção para ela: comece combinando com o Gabriel o que muda (skill `superpowers:brainstorming`) e escreva a seção no spec antes do plano. Depois: conquistas, XP, desafios, compartilhar card, comparar carros, mapa, animação de revelação e tema claro.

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
- O progresso conta **versões**: cada versão (ex.: 992 Carrera, 992 GT3) é um card. No código e no banco a entrada continua se chamando `Generation`/`generation_id`.
- Os nomes e as cores das 6 raridades ficam como estão.
- O catálogo é editado pelo Gabriel em arquivos CSV na pasta `catalogo/` (abre no Excel; guia em `catalogo/LEIA-ME.md`) e importado com `npm run catalog:import`. Detalhes no spec, seção 8. **Decidido em 2026-12-08:** sem Google Sheets, porque o conector do Google do Claude está na conta "Hugo coelho", que não é modkii, e não dá para trocar a conta só num chat. Não crie nada no Google Drive por esse conector.
- Não rode `npx expo lint`: o projeto não tem ESLint instalado e o comando instala o ESLint sozinho (biblioteca nova, que a Fase 3 não permite).
