# Cardex — contexto do projeto para o Claude Code

App pessoal do Gabriel: uma "Pokédex de carros" para car spotting. Você fotografa um carro esportivo, escolhe o modelo no catálogo e ele entra na **Cardex** com uma raridade. O app mostra o progresso por **marca** e por **coleção**. Não vai ser lançado nas lojas: é um projeto pessoal e de portfólio.

## Leia antes de qualquer coisa
1. `docs/superpowers/specs/2026-12-03-cardex-design.md`: o documento de design (fonte da verdade).
2. `docs/historico-decisoes.md`: o resumo da conversa de brainstorming em que tudo foi decidido, com o porquê de cada escolha.
3. O plano da fase atual em `docs/superpowers/plans/`.

## Fases (em ordem; não pule)
1. **App.** Design, login e todas as funcionalidades, com dados locais. Plano: `docs/superpowers/plans/2026-12-03-cardex-fase-1-app.md`.
2. **Supabase.** Login real e coleção na nuvem, ainda sem o catálogo real de carros. Plano: `docs/superpowers/plans/2026-12-06-cardex-fase-2-supabase.md`.
3. **Catálogo.** JSON dos carros esportivos, montado **junto com o Gabriel** (o Claude rascunha e ele revisa). Plano: `docs/superpowers/plans/2026-12-06-cardex-fase-3-catalogo.md`.

**Onde paramos (2026-12-08):** Fases 1 e 2 aprovadas. A Fase 3 está em execução na própria conversa, com a skill `superpowers:executing-plans` (o Gabriel confirmou o plano). Tasks 1 a 10 prontas: o catálogo tem 770 versões em 15 marcas, todas as do spec (o Gabriel disse que revisou os quatro lotes em 2026-12-08; os CSV não mudaram, então os dados são o rascunho do Claude, feito de memória). Task 11 em andamento: as 15 coleções estão em `catalogo/Colecoes.csv` e os testes do catálogo real em `src/catalog/catalog.test.ts`. A revisão final do branch por um revisor independente já foi feita (2026-12-08): nenhum achado crítico e três correções no importador, com testes: erro da validação agora diz o arquivo e a linha; CSV de marca faltando, renomeado, repetido ou salvo como `.xlsx` é erro; versão que some para a importação (tirar de propósito: `npm run catalog:import:remove`). Os achados menores ficaram anotados, sem correção. **Falta, nesta ordem:** (1) a revisão do Gabriel em `Colecoes.csv`; (2) conferir as capturas na nuvem: no SQL editor do painel do Supabase, logado na conta modkii, rodar `select distinct generation_id from public.sightings order by 1;` e ver se todos os IDs existem no catálogo (o navegador interno do Claude não está logado e o conector do Supabase é da conta ugguito, então quem roda é o Gabriel, ou ele entra na conta no navegador interno); (3) o teste dele no iPhone (busca "gt3 rs" e "huracan evo", Huracán EVO contando, telas da Ferrari e da Porsche rolando, coleção "Esportivos dos anos 2010" abrindo) e a aprovação dos critérios do spec 8.1, que já foram mostrados a ele; (4) fechar a Task 11 e encerrar com `superpowers:finishing-a-development-branch`. Ficaram de fora SUVs, picapes e carros de Fórmula 1; sedãs e peruas só entraram nas marcas alemãs do lote 3 (M3, M5, RS6, C 63...), onde eles são o esportivo da marca. Entraram com aviso na coluna Observações alguns carros de outra marca do mesmo grupo (Lexus LFA em Toyota, Shelby Cobra em Ford, Mercedes-Benz antigos em Mercedes-AMG) e três clássicos brasileiros (Opala SS, Maverick GT, Escort XR3). Ele ainda não disse se quer mudar isso. Enquanto o plano roda, o andamento e as decisões ficam em `.superpowers/sdd/2026-12-06-cardex-fase-3-catalogo/progress.md` (fora do git). Para testar no iPhone: `npx expo start` nesta pasta e escanear o QR com a Câmera (ou digitar `exp://<IP do PC>:8081` no Expo Go).

A identificação automática por IA foi **descartada** em 2026-12-04: fotos de spotting nem sempre são nítidas e ela erraria muito. O registro é sempre manual (spec, seção 9).

Depois: **revisão de UI/UX** (o Gabriel quer várias mudanças na interface e na experiência; nenhuma das 3 fases cuida disso, então não misture mudanças de design nelas), conquistas, XP, desafios, compartilhar card, comparar carros, mapa, animação de revelação e tema claro.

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
- **Preto e branco, minimalista, um pouco brutalista:** bordas retas de 1px, grade visível, tipografia forte, sem sombras e sem cantos arredondados. Na Fase 1, só o tema escuro (fundo `#000000`, texto `#FFFFFF`).
- **A cor aparece só na raridade.** Cada raridade tem uma cor e uma **tinta suminagashi feita de pontos** nessa cor, em volta do card. É a mesma ideia das animações de tinta em pontos do portfólio. Se o código do portfólio estiver acessível, reaproveite o algoritmo e as fontes de lá.
- **Fontes:** pergunte ao Gabriel quais são as do portfólio. Até ele responder, use Space Grotesk + JetBrains Mono.
- Raridades, cores e intensidades estão no spec (seção 6.4). Os nomes são: Comum, Raro, Épico, Lendário, Exótico e Mítico.

## Decisões tomadas na Fase 3 (2026-12-06)
- O progresso conta **versões**: cada versão (ex.: 992 Carrera, 992 GT3) é um card. No código e no banco a entrada continua se chamando `Generation`/`generation_id`.
- Os nomes e as cores das 6 raridades ficam como estão.
- O catálogo é editado pelo Gabriel em arquivos CSV na pasta `catalogo/` (abre no Excel; guia em `catalogo/LEIA-ME.md`) e importado com `npm run catalog:import`. Detalhes no spec, seção 8. **Decidido em 2026-12-08:** sem Google Sheets, porque o conector do Google do Claude está na conta "Hugo coelho", que não é modkii, e não dá para trocar a conta só num chat. Não crie nada no Google Drive por esse conector.
- Não rode `npx expo lint`: o projeto não tem ESLint instalado e o comando instala o ESLint sozinho (biblioteca nova, que a Fase 3 não permite).
