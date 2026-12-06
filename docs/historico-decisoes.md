# Cardex — histórico das decisões (resumo do brainstorming de 03/12/2026)

Resumo da conversa no Claude em que o projeto foi desenhado. A conversa em si não pode ser exportada, então aqui está o que foi decidido e por quê, na ordem em que aconteceu.

## 1. A ideia
- Uma "Pokédex de carros" para car spotters: tirar a foto de um carro na rua, descobrir qual é e salvar na **Cardex**, com raridade (ex.: VW comum, Ferrari épica ou lendária, Bugatti exótica ou mítica).
- O visual seria o mesmo do portfólio do Gabriel: preto e branco, minimalista com um pouco de brutalismo, animações de tinta suminagashi feitas com pontos.

## 2. O mercado já tem vários apps assim
Pesquisa na App Store: MotorDex (níveis de raridade até Lendário e Mítico), CarBN (troca de cartas), CarSpotter (ranking; níveis comum/raro/exótico/lendário), Spottr, CarSnap, entre outros.
**Conclusão do Gabriel:** como o app é pessoal e não vai ser lançado, as mecânicas podem ser copiadas desses apps. O diferencial é o **design**.

## 3. O toque de design
- A raridade aparece pela **cor** e por uma **tinta suminagashi na cor da raridade** em volta do card.
- A Cardex é organizada por **marcas** e **coleções**, para mostrar quanto de cada coleção já foi capturado.

## 4. Questionário (22 perguntas) e respostas do Gabriel
| # | Pergunta | Resposta |
|---|---|---|
| 1 | Plataforma | **iOS primeiro**; Android também, se não der muito trabalho |
| 2 | Tecnologia | Gosta de Flutter, mas deixou a escolha para o Claude → **Expo** (motivo na seção 5) |
| 3 | Dados | **Login e nuvem com Supabase** |
| 4 | Ferramenta | **Claude Code** (com o modelo **Fable**) |
| 5 | Gasto com IA | **Zero.** Se a IA complicasse, o usuário digitaria o modelo (depois resolvido com os créditos do Max, seção 6) |
| 6 | Resultado da IA | **3 opções para confirmar**; se nenhuma servir, **o usuário registra manualmente** |
| 7 | Foto da galeria | **Sim**, de início (para testes) |
| 8 | Foto ruim / não é carro | **Salvar como "não identificado"** para corrigir depois |
| 9 | O que é uma entrada | **O modelo, com as gerações como variações** (ex.: cada geração do 911) |
| 10 | Total das coleções | **Catálogo montado antes** |
| 11 | Tamanho inicial | **10–15 marcas** |
| 12 | Coleções | **Automáticas por etiqueta + curadas à mão** |
| 13 | Ficha do carro | **Dados fixos no catálogo, revisados pelo Gabriel** |
| 14 | Raridades | **6 níveis** |
| 15 | Como definir a raridade | **Fixa no catálogo: a IA sugere e o Gabriel revisa** |
| 16 | Raridade com contexto Brasil | **Não, global** |
| 17 | Mecânicas | **Todas menos amigos, ranking e troca**; mapa **só para fotos tiradas pelo app** |
| 18 | Foto no card | **Colorida** |
| 19 | Animação da tinta | **Contínua** |
| 20 | Tema | **Escuro primeiro**; depois o claro, com **fundo branco e suminagashi cinza** |
| 21 | Escopo da versão 1 | **Só carros esportivos** (menos modelos) |
| 22 | Tempo e dinheiro | **Projeto rápido, sem gastar dinheiro e sem complicação.** Se ficasse complexo demais, seria abandonado |

## 5. Por que Expo e não Flutter
- Com o **Expo Go**, qualquer computador e um iPhone bastam para desenvolver de graça, sem Mac e sem conta Apple.
- No Flutter, para instalar no iPhone, é preciso um Mac ou a conta Apple paga (US$ 99/ano). Isso fere a regra de custo zero.
- O mesmo código do Expo roda no Android, e o TypeScript combina bem com o Claude Code.
- A limitação aceita: só podem ser usadas as bibliotecas incluídas no Expo Go.

## 6. IA de identificação (descartada em 04/12/2026, ver seção 9)
- Opções avaliadas: Gemini (faixa gratuita, mas os dados são usados pelo Google) e Claude Haiku 5.5 (US$ 0,10 por milhão de tokens de entrada; menos de US$ 0,001 por scan).
- O Gabriel tem o **plano Max**, que inclui **US$ 100 mensais de crédito de API**. Decisão: **Claude Haiku 5.5**, com custo efetivo zero. Os créditos expiram todo mês, não cobrem o Claude Code e devem ser resgatados em claude.ai → Configurações → Cobrança → API credits. **Recarga automática desativada.**

## 7. Fases (definidas pelo Gabriel)
1. App: design, login e funcionalidades
2. Supabase: login e coleção, ainda sem os carros
3. Geração do JSON com a lista de carros (feita em conjunto)
4. ~~Identificação da foto por IA~~ (descartada em 04/12/2026, ver seção 9)

## 8. Propostas do Claude adotadas por padrão (o Gabriel pode trocar)
- O progresso conta **gerações** ("Porsche 12/48 gerações"). Capturas repetidas só aumentam o "visto Nx".
- Raridades: Comum (cinza), Raro (azul), Épico (roxo), Lendário (dourado), Exótico (carmim), Mítico (multicolor).
- A tinta anima só nos cards visíveis na tela, por causa de bateria e performance.
- Catálogo em um JSON dentro do app; capturas e fotos no Supabase a partir da Fase 2.
- Fotos reduzidas para 1600 px antes de salvar ou enviar.
- Na Fase 1, a foto ruim vai direto para o registro manual. O "não identificado" da resposta 8 entra junto com a IA na Fase 4.

## 9. Mudanças depois da Fase 1
- **04/12/2026: identificação por IA descartada.** Com a Fase 1 pronta, o Gabriel tirou a antiga Fase 4 do projeto. O app é para spotters, e as fotos nem sempre são nítidas (carro em movimento, de longe, à noite), então a IA erraria com frequência. O registro continua manual, pela busca no catálogo. Consequências: o projeto passa a ter 3 fases (App, Supabase, Catálogo); não há chave de API nem uso dos créditos do Max; o "não identificado" da resposta 8 não será feito.

## 10. Fase 2 (2026-12-06)
- O Gabriel pediu para seguir com o app. A lista de carros continua em arquivos do projeto (fácil de editar, com várias versões por carro) e fica para a Fase 3; a Fase 2 cuida só de login e capturas na nuvem.
- Projeto Supabase criado no plano Free (custo zero), em São Paulo, na organização **"modkii's projects"** (conta modkii). Em 2026-12-06 o primeiro projeto tinha sido criado por engano na "ugguito's Org", uma organização de outra conta do Gabriel; ele pediu que o Cardex nunca ficasse lá. O banco foi recriado na conta modkii com as mesmas migrations, o app passou a apontar para o projeto novo e o antigo foi pausado para ser apagado (não tinha contas nem capturas de uso real).
- Decisões tomadas pelo Claude e registradas na spec (seção 7): fotos por URL assinada com cache no aparelho, só ler e criar capturas, quem já entrou continua logado sem internet, sem fila offline.
- Confirmação de e-mail no painel do Supabase: o Gabriel decidiu **desligar** (2026-12-06), para criar conta já entrar no app. Com ela ligada, o Supabase só mandava e-mail para membros da organização e o link caía numa página localhost.
- Durante o teste da Fase 2, o Gabriel avisou que quer fazer várias mudanças de UI/UX no app, mas depois. Como nenhuma das 3 fases é de design, isso entrou no roteiro como uma etapa própria ("Depois").
- **Fase 2 aprovada em 2026-12-06.** O Gabriel testou no iPhone (Expo Go): criou conta, registrou uma Lamborghini Huracán EVO com foto e criou uma segunda conta, que não vê a captura da primeira. Próximo passo: o plano da Fase 3 (catálogo).
