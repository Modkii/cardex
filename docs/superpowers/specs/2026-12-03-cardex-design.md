# Cardex — Documento de design

**Status:** Fases 1 e 2 prontas e aprovadas (Fase 2 em 2026-12-06); Fase 3 detalhada na seção 8 · **Data:** 2026-12-03 · **Atualizado:** 2026-12-06 (Fase 2 detalhada na seção 7; identificação por IA descartada em 2026-12-04, ver seção 9)
**Escopo:** visão geral do projeto + detalhamento da **Fase 1 (app)**. As fases 2 e 3 ganham um plano próprio quando chegar a vez delas.

Legenda: **[decidido]** = escolha do Gabriel · **[proposta]** = escolha do Claude, adotada por padrão; o Gabriel pode trocar.

---

## 1. Intenção

App pessoal tipo "Pokédex de carros" para car spotting: fotografar um carro esportivo, identificá-lo, salvá-lo na **Cardex** com uma raridade e acompanhar o progresso por **marca** e por **coleção**. **[decidido]**

- **Por quê:** projeto pessoal / peça de portfólio. Não será lançado nas lojas. **[decidido]**
- **Diferencial:** as mecânicas são copiadas dos apps que já existem (MotorDex, CarBN, CarSpotter). O que muda é o **design**: o mesmo visual do portfólio do Gabriel (preto e branco, minimalista, um pouco brutalista) e, para cada raridade, uma cor e uma **tinta suminagashi feita de pontos** naquela cor. **[decidido]**

## 2. Objetivos, não-objetivos e antiobjetivos

**Objetivos**
- Rodar no iPhone do Gabriel pelo Expo Go. Android como bônus, com o mesmo código. **[decidido]**
- Custo zero. **[decidido]**
- Construção rápida com o Claude Code (modelo Fable). **[decidido]**
- Cardex por **marcas** e **coleções**, com progresso visível ("12/48"). **[decidido]**

**Não-objetivos (por enquanto)**
- Publicar na App Store ou na Play Store.
- Ranking social ou troca de cartas. **[decidido]**
- Amigos, por enquanto. Era um não-objetivo decidido, mas em 2026-12-09 o Gabriel pediu amigos: mandar pedido de amizade ou seguir uma conta e ver os cards dela. Ele aceitou começar só pelo nível (seção 12), e os amigos viram um passo posterior, com seção e plano próprios. Eles exigem uma tabela pública de perfis (hoje o nome e a foto ficam nos dados da conta, que outra pessoa não lê), regras novas no banco e no armazenamento das fotos, que hoje só o dono lê, e telas novas. **[decidido em 2026-12-09]**
- Carros que não sejam esportivos. **[decidido]**
- Antitrapaça (foto da galeria é permitida para testes). **[decidido]**
- Identificação automática do carro pela foto (IA). O registro é sempre manual, pela busca no catálogo. **[decidido em 2026-12-04]**

**Antiobjetivos (o projeto falha se acontecer, mesmo funcionando)**
- Exigir gasto recorrente ou conta Apple paga.
- Virar um projeto longo. Se uma fase crescer demais, cortar escopo antes de continuar.
- Visual genérico de "app de cartas colorido": a cor aparece **só** na raridade.

## 3. Restrições

- **Expo (React Native + TypeScript)**, testado pelo **Expo Go** no iPhone, sem Mac e sem conta Apple. **[decidido]**
- Usar **somente bibliotecas incluídas no Expo Go**, sempre instaladas com `npx expo install`. Se alguma faltar, parar e avisar o Gabriel antes de trocar de caminho, porque sair do Expo Go pode exigir um Mac.
- **Supabase no plano Free** (a partir da Fase 2): 500 MB de banco, 1 GB de arquivos, pausa após 1 semana sem atividade. **[decidido]**
- Textos do app em **português do Brasil**.

## 4. Abordagens consideradas

| Abordagem | Prós | Contras | Resultado |
|---|---|---|---|
| **Expo (React Native)** | iPhone grátis via Expo Go sem Mac; Android junto; TypeScript combina com o Claude Code | Limitado às bibliotecas do Expo Go | **Escolhida** |
| Flutter | O Gabriel gosta; ótima performance gráfica | iOS exige Mac ou conta Apple paga (US$ 99/ano) para instalar no aparelho | Descartada pelo custo |
| Nativo (Swift) | Melhor experiência no iOS | Exige Mac; sem Android; mais lento de construir | Descartada |

## 5. Fases **[decidido]**

| Fase | Conteúdo | Saída |
|---|---|---|
| **1. App** | Design (visual do portfólio), telas de login e cadastro, câmera e galeria, registro **manual**, card com raridade e suminagashi, Cardex por marca e coleção com progresso, perfil. Os dados ficam **no próprio aparelho**, por trás de interfaces que a Fase 2 substitui. Usa um **catálogo de teste** pequeno. | App completo funcionando offline |
| **2. Supabase** | Login real (e-mail e senha) e coleção (tabela `sightings` e fotos no Storage), **ainda sem o catálogo real de carros**. Troca as implementações locais pelas do Supabase, sem mudar as telas. | Dados na nuvem |
| **3. Catálogo** | Feito em conjunto: JSON dos carros esportivos (≈10–15 marcas, modelos, gerações, raridade, ficha, coleções). A IA faz o rascunho e o Gabriel revisa. | Catálogo real em `src/catalog/data/` |
| **Depois** | **Revisão de UI/UX**: o Gabriel quer fazer várias mudanças na interface e na experiência depois que o app estiver funcionando (pedido de 2026-12-06; ordem a combinar). Conquistas, XP, desafios semanais, compartilhar card como imagem, comparar dois carros, mapa (só para fotos tiradas pelo app), animação de revelação, **tema claro** (fundo branco, tinta cinza). **[decidido]** A revisão de UI/UX e o tema claro estão na seção 11; o **nível e XP**, na seção 12 (2026-12-09). Os **amigos** (pedido de 2026-12-09) vêm depois do nível, num passo próprio. | Versão completa |

---

## 6. Fase 1 em detalhe

### 6.1 Stack **[proposta]**
- Expo (template padrão de `create-expo-app`, na versão de SDK do Expo Go atual) + **TypeScript strict**.
- **expo-router** para a navegação.
- **@shopify/react-native-skia** + **react-native-reanimated** para a tinta.
- **expo-camera**, **expo-image-picker**, **expo-image-manipulator**, **expo-file-system**, **expo-crypto**.
- **@react-native-async-storage/async-storage** para os dados locais.
- **expo-font** com as fontes do portfólio (ver 6.4).
- Testes: **jest-expo** + **@testing-library/react-native**.

### 6.2 Arquitetura
- **Serviços injetáveis:** as telas nunca chamam o armazenamento diretamente. Usam um `ServicesProvider` que entrega `auth: AuthService`, `sightings: SightingsRepository` e `catalog: Catalog`. Na Fase 1, as implementações são locais (AsyncStorage + arquivos no aparelho). Na Fase 2, `createServices()` passa a devolver as implementações do Supabase, com as mesmas interfaces.
- **Login local da Fase 1:** só um substituto para desenvolvimento, **não é segurança de verdade**. Guarda usuários e um hash da senha no aparelho. As regras de validação são as mesmas do Supabase: e-mail válido e senha com **mínimo de 6 caracteres**.
- **Catálogo:** arquivo JSON dentro do app. A lógica (consultas, coleções, progresso) é feita de funções puras testadas.

### 6.3 Telas
1. **Login / Cadastro.** Uma tela com alternância "Entrar" / "Criar conta": e-mail, senha e mensagens de erro em português.
2. **Cardex (início).** Abas **Marcas** e **Coleções**. Cada linha mostra o nome, uma barra de progresso e "capturados / total". Se o total for 0, mostra "—".
3. **Marca / Coleção.** Grade agrupada por **modelo**, com as **gerações** como variações. As gerações não capturadas aparecem como silhueta "???" (sem cor e sem tinta).
4. **Card.** Foto colorida **[decidido]**, marca + modelo + geração, anos, selo de raridade, suminagashi animado em volta **[decidido]**, ficha técnica, curiosidade, "visto Nx" e a lista de capturas (data + miniatura).
5. **Capturar.** Botão central com duas opções: **Câmera** e **Galeria**. Depois vai para **Registrar**: busca no catálogo (marca, modelo ou geração, sem diferenciar acentos nem maiúsculas) e confirmação. A opção **"Não está na lista"** registra como **fora do catálogo**, digitando o nome: fica salvo, mas não conta no progresso.
6. **Perfil.** E-mail, total de capturas (desde 2026-12-09, o número de versões capturadas, igual ao da tela inicial; ver 11.2, item 25), captura mais rara, lista "fora do catálogo" e botão **Sair**.

Navegação **[proposta]:** barra inferior com **Cardex · Capturar (central) · Perfil**.

### 6.4 Design
- **Base [decidido]:** a mesma linguagem do portfólio: preto e branco, minimalista, toque brutalista (bordas retas de 1px, grade visível, tipografia forte, sem sombras nem cantos muito arredondados). Na Fase 1, **só o tema escuro**: fundo `#000000`, texto `#FFFFFF`, cinzas para o secundário. **Nenhuma cor fora das raridades.**
- **Fontes:** usar as mesmas do portfólio. **O builder pergunta ao Gabriel quais são** (ou pede o repositório do portfólio). Enquanto isso, usa um par provisório **[proposta]**: Space Grotesk (títulos) + JetBrains Mono (números e rótulos), via `@expo-google-fonts`.
- **Raridades: 6 níveis [decidido]**. Nomes, cores e intensidade **[proposta]**:

| id | Nome | Cor da tinta | Intensidade (0–1) |
|---|---|---|---|
| `comum` | Comum | `#8C8C8C` | 0.15 |
| `raro` | Raro | `#3D7BFF` | 0.30 |
| `epico` | Épico | `#9B5CFF` | 0.50 |
| `lendario` | Lendário | `#E8B23A` | 0.70 |
| `exotico` | Exótico | `#D7263D` | 0.85 |
| `mitico` | Mítico | multicolor: `#3D7BFF`, `#9B5CFF`, `#E8B23A`, `#D7263D` | 1.00 |

- **Suminagashi:** pontos formando a tinta marmorizada do portfólio (faixas sinuosas, fios paralelos, dobras) em volta da foto, que balança na água. A **intensidade** define a quantidade de tinta (pontos mais numerosos e um pouco maiores) e a vida do balanço. No Mítico, cada gota de tinta tem uma das quatro cores. Até 2026-12-09 eram anéis concêntricos que se abriam; a troca está na seção 11.4 ("Tinta dos cards"). **Animação contínua [decidido]**, mas **só nos cards visíveis na tela [proposta, por causa de bateria e performance]**. É o mesmo conceito do suminagashi de pontos do portfólio. Se o código do portfólio estiver disponível, reaproveitar o algoritmo de lá.

### 6.5 Modelo de dados

**Catálogo** (desde a Fase 3, guardado em `src/catalog/data/`: um arquivo por marca em `brands/<marca>.json`, com `{ "brand", "models" }`, e `collections.json`; o app junta tudo neste formato):
```json
{
  "brands": [{ "id": "porsche", "name": "Porsche", "country": "DE" }],
  "models": [{
    "id": "porsche-911", "brandId": "porsche", "name": "911",
    "generations": [{
      "id": "porsche-911-993", "name": "993", "years": "1994–1998",
      "rarity": "lendario", "tags": ["anos-90", "coupe"],
      "specs": { "hp": 272, "zeroTo100": 5.6, "topSpeedKmh": 270, "unitsProduced": 68881 },
      "fact": "Último 911 refrigerado a ar."
    }]
  }],
  "collections": [
    { "id": "anos-90", "name": "Esportivos anos 90", "rule": { "tag": "anos-90" } },
    { "id": "trindade", "name": "Trindade dos hipercarros", "generationIds": ["..."] }
  ]
}
```
- **Coleções [decidido: automáticas + curadas]:** uma coleção reúne as gerações com a etiqueta `rule.tag` **mais** as de `generationIds`, sem repetir. IDs desconhecidos são ignorados.
- **Raridade [decidido]:** fixa por geração no catálogo, revisada pelo Gabriel, global (sem ajuste para o Brasil).
- **Catálogo de teste da Fase 1:** 3 marcas, 2–3 modelos cada, gerações cobrindo as **6 raridades** e 2 coleções (uma por etiqueta, outra curada). Dados ilustrativos, substituídos na Fase 3.

**Captura (`Sighting`):** `id`, `userId`, `generationId` (nulo se fora do catálogo), `customName` (nome digitado, se fora do catálogo), `photoUri`, `takenAt`, `source` (`camera` | `gallery`), `lat`/`lng` (sempre nulos na Fase 1), `createdAt`.

**Foto:** reduzida para no máximo **1600 px no lado maior**, JPEG com qualidade **0.8**, sem aumentar fotos menores. Na Fase 1 é copiada para `documentDirectory/sightings/<id>.jpg`.

**Progresso [decidido em 2026-12-06, ver seção 8]:** cada entrada do catálogo conta 1. Desde a Fase 3, a entrada é a **versão**: "Porsche 12/48" = 12 versões de Porsche capturadas, de 48 no catálogo. Capturar de novo a mesma geração só soma no "visto Nx". Capturas fora do catálogo e capturas de gerações que não existem mais no catálogo não contam.

### 6.6 Pronto quando
1. O app abre no **Expo Go do iPhone**.
2. Criar conta, entrar, sair e reabrir o app já logado.
3. Câmera ou galeria → registrar → o card aparece com a raridade e a tinta na cor certa.
4. O progresso da marca e das coleções daquele carro é atualizado.
5. Os dados continuam lá depois de fechar e reabrir o app.
6. Um carro fora do catálogo aparece no Perfil e não conta no progresso.
7. Negar a permissão da câmera ou da galeria mostra uma mensagem, e o app não trava.

### 6.7 Fica a critério do builder
Estrutura interna dos componentes, detalhes do algoritmo de pontos (respeitando cor e intensidade), transições entre telas e microinterações.

---

## 7. Fase 2: Supabase

Plano: `docs/superpowers/plans/2026-12-06-cardex-fase-2-supabase.md`.

**Escopo [decidido em 2026-12-06]:** só o login e as capturas (com as fotos) vão para a nuvem. O catálogo continua em arquivos do projeto e é assunto da Fase 3.

- **Projeto:** Supabase no plano Free, região `sa-east-1` (São Paulo), na organização "modkii's projects" da conta modkii (nunca em outra conta). O schema fica versionado em `supabase/migrations/`.
- **Login:** Supabase Auth com e-mail e senha. A sessão fica guardada no aparelho e é renovada sozinha. **Decidido em 2026-12-06:** a confirmação de e-mail fica **desligada** no painel, já que o app é para uso próprio; criar conta já entra no app. Com o cadastro aberto, qualquer pessoa com o app pode criar conta e usar o espaço de fotos (1 GB no Free); depois de criar as contas que quiser, dá para desligar novos cadastros no painel. O app funciona nos dois casos: com a confirmação ligada, criar conta mostra o aviso para confirmar pelo e-mail e a pessoa só entra depois. Atenção: no plano Free, sem SMTP próprio, o Supabase só envia e-mail para membros da organização; com a confirmação ligada, outras pessoas não conseguem criar conta.
- **Abrir sem internet:** quem já entrou continua logado (o app espera a sessão por no máximo 2,5 s e abre com o último usuário); a Cardex avisa que não conseguiu carregar e oferece "Tentar de novo". **Sair** também funciona sem internet.
- **Tabela `sightings`:** colunas da seção 6.5 em snake_case (`photo_path` no lugar de `photoUri`), `user_id` ligado a `auth.users` com exclusão em cascata. RLS: cada usuário só lê e cria as próprias linhas. Editar e apagar ficam de fora, porque o app ainda não tem essas ações.
- **Fotos:** bucket privado `sightings`, caminho `<user_id>/<id>.jpg`, só JPEG, até 5 MB por arquivo, RLS pela pasta do usuário. O app mostra cada foto por URL assinada (24 h) e a guarda em cache no aparelho pela chave do caminho, para não baixar de novo a cada abertura.
- **Chaves:** o app usa só a URL do projeto e a chave *publishable* (`EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), num `.env` fora do git. A chave secreta nunca entra no app.
- **Sem `.env`**, o app usa as implementações locais da Fase 1 (é o que os testes usam). O Perfil mostra onde as capturas estão: na nuvem ou só no aparelho.
- **Rede:** registrar uma captura precisa de internet. Sem conexão, o app avisa e deixa tentar de novo sem perder a tela. Fila offline fica para depois.
- `SupabaseAuthService` e `SupabaseSightingsRepository` implementam as mesmas interfaces da Fase 1; as telas não mudam de fonte de dados. Os dados locais de teste **não** são migrados **[proposta]**.

### 7.1 Pronto quando
**Aprovada pelo Gabriel em 2026-12-06**, depois do teste no iPhone. No painel: 2 contas, a captura (com a foto na pasta da conta) só aparece para quem a registrou.

1. Criar conta e entrar com e-mail e senha no Expo Go; fechar e reabrir já logado; sair.
2. Registrar uma captura com foto: a linha aparece na tabela `sightings` e o arquivo aparece no bucket, na pasta do usuário.
3. Apagar o app (ou entrar em outro aparelho) e entrar de novo: as capturas e as fotos voltam.
4. Uma segunda conta não vê nem acessa as capturas e as fotos da primeira.
5. Sem internet: a Cardex avisa e deixa tentar de novo; registrar mostra o erro e não perde a tela.
6. `npm test` e `npx tsc --noEmit` passam, e os avisos de segurança do Supabase não acusam nada na tabela nem no bucket.

## 8. Fase 3: Catálogo

Plano: `docs/superpowers/plans/2026-12-06-cardex-fase-3-catalogo.md`.

Montado em conjunto com o Gabriel: o Claude rascunha cada marca e o Gabriel revisa. **Decidido em 2026-12-06:**

- **Cada versão é um card.** A entrada do catálogo deixa de ser só a geração e passa a ser a **versão** (ex.: 911 "992 Carrera", "992 GT3", "992 GT3 RS"; 917 de rua e 917K de Le Mans). Cada versão tem raridade própria e conta 1 no progresso ("Porsche 12/48 versões"). No código e no banco a entrada continua se chamando `Generation`/`generation_id`, para não mexer na Fase 2; só os textos do app passam a dizer "versões". **[mudou em 2026-12-09: com o pedido de poucas variações, abaixo, o 992 virou um card só, com o GT3 e o GT3 RS dentro dele]**
- **Marcas do primeiro lote (15):** Porsche, Ferrari, Lamborghini, McLaren, Aston Martin, Bugatti, Pagani, Koenigsegg, Mercedes-AMG, BMW M, Audi, Nissan, Toyota, Chevrolet e Ford. Só carros esportivos (inclui carros de corrida e de rua). **[mudou em 2026-12-09: entram também carros comuns com apelo e clássicos populares; ver "Mais carros, não só esportivos", abaixo]**
- **Raridades:** os 6 nomes e cores da seção 6.4 ficam como estão.
- **Onde se edita [decidido em 2026-12-08]:** em arquivos CSV na pasta `catalogo/` do projeto, abertos no Excel: `Marcas.csv`, `Colecoes.csv` e um arquivo por marca (`Porsche.csv`, `Aston Martin.csv`). O guia de edição é `catalogo/LEIA-ME.md`. O comando `npm run catalog:import` converte a pasta em arquivos do app, `src/catalog/data/brands/<marca>.json` e `src/catalog/data/collections.json`, e um teste confere que a pasta e os dados do app estão iguais. O app continua funcionando sem internet e sem custo. A primeira ideia era uma planilha no Google Sheets; foi trocada porque o conector do Google do Claude está numa conta que não é a modkii e não dá para trocar a conta só num chat. O importador lê o CSV como o Excel em português salva (ponto e vírgula, vírgula decimal, UTF-8 ou Windows-1252) e também o do Google Sheets (vírgula).
- **Colunas do arquivo de cada marca:** Modelo, Versão, Anos, Raridade, Etiquetas, Potência (cv), 0–100 km/h (s), Vel. máx. (km/h), Unidades, Curiosidade, ID e Observações (anotações; o app ignora). Obrigatórias: Modelo, Versão, Anos e Raridade. Aceita vírgula decimal ("5,6") e ponto de milhar ("1.270"). A etiqueta da década (`anos-90`, `anos-2000`…) entra sozinha, pelo primeiro ano.
- **IDs:** `marca-modelo-versao` em minúsculas e sem acento (ex.: `lamborghini-huracan-evo`). O ID de uma versão **nunca muda** depois de criado, mesmo se o nome mudar, porque as capturas apontam para ele. Quando uma versão some, a importação para, não grava nada e diz qual é, porque as capturas dela deixam de contar; para tirar uma versão de propósito existe `npm run catalog:import:remove`. **[mudança da revisão final de 2026-12-08, mostrada ao Gabriel antes de ele aprovar a fase: antes era só um aviso no fim de uma importação que dava certo, e renomear uma linha com o ID em branco trocava o ID sem ninguém notar]**
- **Raridade no rascunho [proposta]:** o Claude usa a produção e a idade como guia: 20 mil ou mais, Comum; 5 a 20 mil, Raro; 1 a 5 mil, Épico; 100 a 999, Lendário; 10 a 99, Exótico; menos de 10, carro de corrida ou protótipo, Mítico. Carro com mais de 30 anos sobe um nível. A palavra final é do Gabriel.
- **Coleções [proposta]:** uma por década (pela etiqueta automática), "Hipercarros" (etiqueta `hipercarro`), "Carros de corrida" (etiqueta `pista`) e curadas como "Trindade dos hipercarros" (918 Spyder, LaFerrari, P1) e "Ícones dos pôsteres". O Gabriel revisa em `Colecoes.csv`. Desde 2026-12-09 há também "Carros dos anos 1900" (o Rolls-Royce Silver Ghost é de 1906).
- **Mais 46 marcas [pedido de 2026-12-09; rascunho do Claude, pendente de revisão]:** "vamos adicionar mais veículos, vou te mandar uma pasta com as logos das marcas que vão ser adicionadas. primeiro veja todas e divida por grupo, para colocarmos que nem as ultimas, depois coloque as marcas no padrão preto e branco na coleção." Sete lotes, por país, como na Fase 3: (1) Itália: Alfa Romeo, Maserati, Fiat e Abarth; (2) Reino Unido: Lotus, Jaguar, Bentley, Rolls-Royce e Mini; (3) Japão: Honda, Acura, Mazda, Mitsubishi, Subaru, Suzuki, Lexus e Infiniti; (4) Estados Unidos: Dodge, Pontiac, Chrysler, Cadillac, Tesla, DeLorean, Jeep, RAM e Hummer; (5) França e Romênia: Renault, Alpine, Peugeot, Citroën, DS e Dacia; (6) Alemanha, Suécia, Coreia e China: Volkswagen, Volvo, Hyundai, Kia, BYD, Chery e JAC; (7) hipercarros e preparadoras: Rimac, W Motors, Apollo, Hennessey, RUF, Brabus e Mansory. Com as 15 de antes, são **61 marcas e 772 versões**. O Gabriel ficou longe do PC e deu permissão para continuar sozinho ("tem toda a permissão de usar a minha maquina e de continuar gerando os documentos com os veículos e os adicionando no app"), então os lotes não passaram pela aprovação dele e as escolhas abaixo são do Claude. Os dados são rascunho de memória, como na Fase 3. Escolhas: (a) entram os esportivos de rua e de corrida, como antes, e as versões de alto desempenho em qualquer carroceria (Trackhawk, TRX, CT5-V Blackwing, Model S Plaid); (b) a marca que ficaria quase vazia recebe os carros mais marcantes dela (Chery, JAC, Dacia, Jeep, RAM, Hummer, Rolls-Royce, BYD, DS), porque o importador recusa marca sem versões; (c) as 15 marcas antigas continuam sem SUVs nem picapes, uma incoerência para o Gabriel decidir [decidida no item seguinte: entram os SUVs esportivos]; (d) cada carro vai na marca do emblema e, se ela não está no catálogo, na marca do mesmo grupo, com aviso em Observações (Plymouth em Chrysler, Lancia em Fiat, Polestar 1 em Volvo, Yangwang U9 em BYD); (e) preparadora só com os carros vendidos com o nome dela (RUF CTR, Brabus Rocket, Venom); (f) o Lexus LFA saiu de Toyota e foi para a Lexus, sem perder captura (coluna IDs antigos, abaixo). Os logotipos em cinza estão na seção 11.4.
- **Poucas variações [pedido de 2026-12-09]:** "esta muito difícil o uso do app para registrar devido a quantidade de opçoes que tem, gostaria de tentar diminuir isso, por exemplo o porche 917 tem 5 versões, e não espero que o usuário padrão vá saber diferenciar cada uma. Entao vamos tentar colocar todos carros sim, porem de uma forma mais simplificada e somente criar as variações quando muito necessárias.. o 917 por exemplo viraria somente um ou 2, os carros de corrida e a versão streetlegal." Vale para as 46 marcas novas e para as 15 antigas, que passaram de 770 para 393 cards sem perder nenhum modelo. Regra usada pelo Claude: um card por carro, ou por geração que se reconhece de longe; variação própria só para o carro de corrida ao lado do de rua (917, 959, CLK GTR), uma carroceria própria (speedster, 930 Turbo, Sport Quattro) ou outro carro com o mesmo nome décadas depois (3.0 CSL de 2022, 935 de 2019). O card juntado fica com a raridade da versão mais comum (um CSL ou um Black Series conta como a versão comum) e com as unidades somadas (o aviso fica em Observações quando a soma pode contar a mesma série duas vezes). Os IDs que as coleções curadas citam continuaram como ID principal dos cards juntados.
- **Coluna IDs antigos [decidido em 2026-12-09, para o pedido acima]:** a versão que fica guarda os IDs das que foram juntadas nela (`formerIds` em `Generation`). O importador não conta esses IDs como removidos, e o app passa as capturas e a showroom com um ID antigo para o card que ficou (`withCurrentGenerationIds` no `SightingsContext`, `currentGenerationId` no `useShowroom`), sem mexer no banco. A validação recusa um ID antigo que ainda é de uma versão ou que está em duas. A mesma coluna leva uma versão para outra marca (o LFA na Lexus guarda os dois IDs de Toyota). A busca (do registro e da aba Coleção) também acha o card pelos IDs, o dele e os antigos: "gt3 rs" acha o card do 992. Quem casa pelo nome vem antes de quem casa só pelos IDs. O `getGenerationRef` passou a usar um índice por catálogo, no lugar de refazer as referências a cada chamada.
- **Mais carros, não só esportivos [pedido de 2026-12-09; rascunho do Claude, pendente de revisão]:** "adicione mais carros, como mazda mx3, mitsubishi galant. esta com pouquissimos carros agora, tente evitar um pouco das 1000 versoes por carro porem adicione quase que sempre uma versao." Perguntado, o Gabriel escolheu "Também clássicos populares" (esportivos de qualquer preço, carros comuns com versão esportiva ou fama entre fãs, e os carros marcantes não esportivos que todo mundo reconhece, como Fusca, Kombi, Chevette, Uno e Corolla) e, para os SUVs, "Sim, os esportivos" (Urus, Purosangue, Cayenne, G 63, X5 M, RS Q8, DBX), o que resolve a escolha (c) do item anterior. Foram 12 grupos de marcas, rascunhados de memória, com +871 cards: o catálogo passou de **772 para 1.643 versões**, nas mesmas 61 marcas. Só entraram linhas novas; nenhuma linha de antes mudou, menos duas correções de cobertura: o card "SC e Carrera 3.2" do 911 virou "Série G" (1974–1989, o 2.7 não tinha card) e o "240Z (S30)" virou "240Z a 280Z (S30)" (1969–1978), os dois com o mesmo ID. Escolhas do Claude: (a) quase sempre um card por carro, mesmo com muitas gerações; um segundo card só para a versão esportiva famosa com nome próprio (GTI, Type R, SS, VR-4) ou para a de corrida, e gerações separadas só quando são quase outro carro; (b) quando o carro já existia só com a versão esportiva, o carro comum entrou ao lado, com o mesmo Modelo (Galant ao lado do VR-4, Opala ao lado do SS); (c) a BMW M e a Mercedes-AMG representam a BMW e a Mercedes-Benz inteiras, sem aviso; (d) marca fora do catálogo só com carros muito famosos e na marca do mesmo grupo, com aviso (Buick e Opel em Chevrolet, Lincoln e Troller em Ford, Plymouth e Simca em Chrysler, Seat e Skoda em Volkswagen, Land Rover em Jaguar, Genesis em Hyundai, Maybach em Mercedes-AMG); (e) a regra dos 30 anos conta pelo carro mais novo do card, então um card que vai até hoje não sobe de raridade; (f) as coleções de década passaram a se chamar "Carros dos anos ..." e entrou "Carros dos anos 10" (Bugatti Type 13, Chevrolet 490). Os pontos a conferir, grupo por grupo, estão na nota `marcas-novas-cardex.md` da pasta de notas das sessões.

### 8.1 Pronto quando
**Aprovada pelo Gabriel em 2026-12-08.** Duas ressalvas: nenhum CSV mudou nas revisões dele, então os dados são o rascunho do Claude, feito de memória (item 1); e a consulta das capturas na nuvem não foi feita, embora o ID `lamborghini-huracan-evo` esteja no catálogo (item 3).

1. As 15 marcas estão no app, cada uma revisada pelo Gabriel no CSV dela, e as 6 raridades aparecem.
2. A busca do registro acha versões por marca, modelo ou versão (ex.: "gt3 rs", "huracan evo").
3. A Huracán EVO já registrada continua contando no progresso.
4. As coleções aparecem com progresso e abrem a lista de versões.
5. Mudar uma linha num CSV de `catalogo/` e rodar `npm run catalog:import` atualiza o app; um erro mostra o arquivo e a linha, sem estragar os dados do app.
6. `npm test` e `npx tsc --noEmit` passam, e a validação do catálogo não acusa nada.
7. O app abre no Expo Go do iPhone, e a tela da maior marca rola sem travar.

## 9. Identificação por IA: descartada **[decidido em 2026-12-04]**
A antiga Fase 4 (foto enviada ao Claude Haiku por uma Edge Function do Supabase, com 3 sugestões) foi tirada do projeto. Motivo do Gabriel: o app é para spotters, e fotos de spotting nem sempre são nítidas (carro em movimento, de longe, à noite, parcialmente coberto), então a identificação erraria com frequência. O registro continua manual, pela busca no catálogo ou por "Não está na lista". Também deixa de existir qualquer dependência de chave de API ou créditos.

## 10. Cena de pontos na tela Cardex **[decidido em 2026-12-08]**

Não faz parte das três fases nem da revisão de UI/UX: é um pedido à parte do Gabriel para a primeira tela do app.

### 10.1 Intenção
Quando o app abre, o topo da tela Cardex mostra um veículo formado só por pontos brancos, do mesmo jeito que a tinta suminagashi do app e do portfólio é feita de pontos. Um toque na cena desfaz o veículo e os mesmos pontos formam outro, de outra classe. A referência do Gabriel é uma imagem de fundo quase preto com uma cena grande de pontos em cima, uma frase em fonte mono cinza com uma palavra branca, um botão branco e colunas de links embaixo.

### 10.2 O que o Gabriel decidiu
- É a tela Cardex do próprio app (`src/app/(tabs)/index.tsx`), não uma página web.
- O ciclo, nesta ordem: Koenigsegg Jesko (hipercarro), Ford Bronco (off-road) e os doze que o Gabriel mandou em 2026-12-09, na ordem da lista dele ("adicione esses carros no mostruário"): Aston Martin Vantage, Subaru WRX STI, Nissan GT-R, Mercedes-AMG GT 63 S, Porsche Cayenne, Porsche 911 GT3, Bugatti Divo, Pagani Huayra, Lamborghini Revuelto, Ferrari LaFerrari, McLaren P1 e Rolls-Royce Wraith; depois volta ao Jesko. O app sempre abre no Jesko. As classes embaixo do nome são escolha do Claude: Esportivo (Vantage, GT-R), Sedã (WRX STI, GT 63 S), SUV (Cayenne), Pista (911 GT3), Hipercarro (Divo, Huayra, LaFerrari, P1), Supercarro (Revuelto) e Grã-turismo (Wraith).
- **Ordem sorteada** (seção 11.2, item 21; pedido de 2026-12-09): "deixe a ordem dos carros que aparecem na aba inicial aleatoria". A lista acima é só a lista dos veículos. A cada vez que a cena abre, a ordem é sorteada, e o primeiro carro também: o app não abre mais sempre no Jesko. Cada rodada passa por todos os carros uma vez; quando ela acaba, outra é sorteada, sem o último carro na frente (o mesmo carro nunca aparece duas vezes seguidas). Toque e troca automática seguem a mesma ordem. Escolha do Claude: rodadas embaralhadas, e não um carro sorteado a cada troca, para nenhum carro repetir logo nem demorar muito a aparecer.
- Cada veículo imita uma imagem que ele manda (carro recortado, visto de três quartos pela frente). Jesko e Bronco chegaram em 2026-12-08, recortados com fundo transparente; os doze, em 2026-12-09, em fotos de catálogo com fundo cinza-claro liso. O Ford Focus RS, de um pedido anterior, ficou fora da lista de 2026-12-09: continua no fim do ciclo, sem imagem, e só aparece se ganhar uma. O ciclo tem só os veículos prontos. O Gabriel pediu um "911 GT3 RS", mas a foto é de um 911 GT3 comum (asa e capô menores que os do RS); perguntado, ele escolheu o nome do que está na foto: "Porsche 911 GT3".
- A tinta de fora do carro fica em movimento o tempo todo, não só no toque. Até 2026-12-09 eram anéis no chão; em 2026-12-09 o Gabriel pediu "os suminagashis se movendo como no portfolio, não o movimento dos anéis", com mais tinta espalhada pela aba: saíram o céu e o chão, e a cena ficou sobre a tinta ao vivo da tela. Ainda em 2026-12-09 ele pediu o app mais limpo, com tinta só no carro do mostruário, nas raridades e nas insígnias: a tinta ao vivo passou a ocupar só a caixa da cena (seção 11.4, "Tinta ao vivo do mostruário").
- A composição da maquete: cena no topo, rolando junto com a lista; embaixo, a frase "Cada **carro** que você vê na rua vira um card." (cinza, com "carro" em branco) e o botão branco "Capturar"; depois o que a tela já tinha (rótulo "Cardex · versões capturadas", progresso, abas Marcas e Coleções, lista). As colunas de links da referência são a lista de marcas e coleções que já existe.

### 10.3 Abordagens consideradas
- **A. Perfis desenhados à mão** (pontos de controle em milímetros, vista lateral). Foi o primeiro rascunho. Não depende de imagem de ninguém, mas cada carro é um desenho demorado e sai esquemático. Trocada quando o Gabriel mandou as imagens.
- **B. Pontilhado a partir de uma imagem** (escolhida). Um gerador lê a imagem recortada e distribui um número fixo de pontos: mais juntos nas áreas claras e nas bordas, quase nenhum no vidro e nas sombras. O carro fica reconhecível em três quartos e um veículo novo custa só uma imagem.
- **C. Modelo 3D ou serviço de IA.** Descartada: custo, licença duvidosa dos modelos e nada disso roda no Expo Go sem peso.

### 10.4 Como fica (escolhas do Claude, o Gabriel não comentou)
- **Gerador fora do app.** `npm run scene:build` lê `cena/fontes/<id>.png` e grava `src/scene/data/<id>.json` (os pontos, já na ordem da troca, e a silhueta do carro em PNG dentro do próprio JSON). Sem biblioteca nova: o leitor de PNG é escrito com o `zlib` do Node. O app só carrega o JSON; nada é calculado no celular.
- **Recorte de fotos com fundo liso** (2026-12-09). Sem transparência, o fundo é a cor da borda da imagem (a mediana de cada canal), ligada à borda, com 8 de folga em cada canal (0–255); antes era "branco acima de 0,965", e o cinza 247 das fotos novas ficava no limite, deixando uns 400 pontinhos soltos em volta de cada carro. Pedaços soltos menores que 0,1% do maior saem (ruído); um pedaço de verdade, como um retrovisor, fica. O que tem a cor do fundo mas fica cercado pelo carro (o vão sob a asa do GT3, um detalhe branco) continua sendo carro. Recortes transparentes ficam como vieram (a antena do Bronco é uma fileira de pixels soltos).
- **Os pontos vão para a thread de animação como Float32Array** (2026-12-09). Ao abrir, a cena manda os pontos de todos os veículos para a thread de UI. Em array comum, isso ia número a número (com 14 veículos, mais de 250 mil números antes do primeiro quadro do carro); em Float32Array, cada veículo vai como um bloco de memória. O mesmo vale para os buffers da troca.
- **As imagens-fonte não entram no git** (`cena/fontes/` está no `.gitignore`): são renders de terceiros. No repositório ficam só os pontos e a silhueta derivados delas. Para gerar de novo é preciso ter a imagem na pasta.
- **Pontilhado:** relaxamento de Lloyd ponderado (os pontos se afastam uns dos outros por igual na vizinhança e se juntam onde a densidade é maior). A densidade é o maior entre o tom (claro = denso), a borda interna (Sobel na luminância) e o contorno do recorte. Sorteio com semente fixa: a mesma imagem dá sempre os mesmos pontos.
- **Todos os veículos têm o mesmo número de pontos** (5.000 por enquanto), para a troca ser ponto a ponto. Se o iPhone não aguentar, baixa-se o número no gerador.
- **Troca:** os pontos são ordenados em faixas verticais (por x, depois por y dentro da faixa), então o ponto i de um carro vai para o ponto i do outro sem cruzar a cena toda. Cada ponto segue uma curva (Bézier com um desvio suave) e sai com um atraso proporcional à distância do toque; dura 1,6 s. Tocar de novo no meio da troca parte de onde os pontos estão.
- **Pontos soltos na troca** (2026-12-09, seção 11.2, item 12). A cada troca, 150 pontos a mais (3% dos do carro) se soltam da borda do carro, cada um no instante em que o ponto de onde sai começa a viajar. Andam de 8 a 30 unidades para fora (a direção sai do centro do carro, com até 0,6 rad de desvio), depressa no começo e parando no fim, e encolhem até sumir em 0,5 a 0,9 s; todos somem antes do fim da troca. Cada um escolhe, entre quatro pontos do carro, o mais perto da borda: saindo do meio, sumiria entre os outros pontos. Cada troca solta um desenho diferente (sorteado pelos ângulos do toque). Desenhados num segundo `Atlas` com o mesmo sprite, por cima do carro; regras em `src/scene/sparks.ts`. Com "reduzir movimento", não há pontos soltos.
- **Tinta:** a cena não tem fundo próprio; atrás dela aparece a tinta ao vivo da tela Cardex (seção 11.4). Um toque na cena, além de trocar o veículo, solta uma gota onde o dedo tocou; a troca automática não solta. A silhueta do carro, na cor do fundo, esconde a tinta que passa por trás dele. (Até 2026-12-09 havia um chão de anéis em perspectiva, `groundShader.ts`, e a tinta do céu; os dois foram removidos.)
- **Desenho:** um `Canvas` do Skia. Os pontos do carro são um `Atlas` (um sprite de ponto, 5.000 transformações atualizadas na thread de UI só durante a troca). Tudo é desenhado numa cena de 390 × 330 e escalado pela largura da tela.
- **Rótulo na cena:** nome e classe do veículo à esquerda, "n / total · toque" à direita. A cena é um botão para leitores de tela ("Trocar de veículo").
- **Botão "Capturar":** abre a aba Capturar. Não abre o card do veículo mostrado porque o Bronco não está no catálogo (SUVs ficaram de fora).
- **Só preto e branco.** A cor continua aparecendo só na raridade.
- **Parada:** a animação para quando a tela Cardex perde o foco. Se o Skia recusar o shader ou o sprite, a cena fica vazia e o resto da tela funciona.

### 10.5 Riscos
- **Desempenho no iPhone:** 5.000 sprites atualizados por quadro durante a troca só foram medidos na maquete em HTML. O teste de verdade é no Expo Go.
- **Origem das imagens:** os pontos são derivados de imagens que o Gabriel mandou, de origem não conferida. Para uso pessoal não muda nada; se o app ou o repositório ficarem públicos, vale trocar por imagens próprias.

### 10.6 Pronto quando
1. Ao abrir o app, a tela Cardex mostra o Jesko formado por pontos, com a tinta do portfólio abrindo e marmorizando ao vivo atrás dele.
2. Cada toque leva ao próximo veículo da ordem sorteada com uma troca suave, e o rótulo acompanha.
3. Marcas, coleções e progresso continuam funcionando, e "Capturar" abre a aba de captura.
4. `npx jest` e `npx tsc --noEmit` passam.
5. O Gabriel aprovou no iPhone (Jesko e Bronco primeiro; os outros três quando as imagens chegarem).

## 11. Revisão de UI/UX: organização, Liquid Glass e modo claro **[decidido em 2026-12-09]**

### 11.1 Intenção
O Gabriel aprovou a cena de pontos no iPhone e pediu uma revisão do app inteiro, com três imagens de referência: deixar o Cardex "mais elegante, fluido e minimalista", perto do Liquid Glass da Apple, sem perder a identidade (preto e branco, JetBrains Mono, tinta em pontos). Nada é refeito do zero: dados, login, catálogo e capturas ficam como estão. Ele pediu para as etapas saírem em ordem, sem pausa para aprovação entre elas.

Esta seção **substitui** a regra antiga de "bordas retas, sem cantos arredondados, grade visível": agora os cantos são levemente arredondados, as superfícies são translúcidas e as linhas divisórias são curtas e discretas. A cor continua aparecendo só na raridade.

### 11.2 O que o Gabriel decidiu
1. **Tela inicial.** Sai a frase "Cada carro que você vê na rua vira um card."; entra um botão branco grande **CAPTURAR**, que abre duas opções ligadas aos fluxos reais: **Importar da biblioteca** e **Câmera**. Abaixo de "versões capturadas", uma área **BADGES** só com espaços quadrados reservados (sem arte, sem badge marcado como conquistado). Marcas e coleções continuam no resto da página.
2. **Aba Coleção.** A aba Capturar da navegação vira **Coleção**, com três categorias: Marcas, Coleções e Busca (por veículo, modelo ou marca), em grade de dois cartões por linha, com estados de busca vazia, com resultados e sem resultados.
3. **Perfil.** Foto de perfil circular (adicionar, trocar, remover; não some ao reabrir o app), e a ordem: conta, total de capturas, mais rara, fora do catálogo, e o botão Sair separado, no fim. Divisórias menores.
4. **Liquid Glass no app todo.** Cantos um pouco mais arredondados, transparência sutil, desfoque de fundo, menos linhas brancas de ponta a ponta. Fundo de **Suminagashi do portfólio**, animado e discreto, no Perfil e na Coleção.
5. **Mostruário.** Saem os pontos soltos acima do veículo (as estrelas); no lugar, o Suminagashi do portfólio. Sai a palavra "TOQUE"; o toque continua funcionando e o veículo passa a trocar sozinho, só com a cena visível e respeitando "reduzir movimento".
6. **Modo claro.** Fundo branco, texto cinza-escuro, Suminagashi em cinza, superfícies e bordas claras. Vale para todas as telas, e a escolha fica salva.
7. **Tinta ao vivo na tela Cardex** (pedido de 2026-12-09, depois das seis etapas): "deixe os suminagashis se movendo como no portfolio, não o movimento dos anéis", e mais tinta espalhada pela aba. Substitui a escolha anterior dele de manter os anéis no chão. Mais tarde, no mesmo dia, ele pediu a onda de volta embaixo do carro e desistiu em seguida ("nao traga a onda de volta"): o chão continua sem os anéis.
8. **Deslizar entre as abas** (mesmo pedido): arrastar o dedo para os lados troca de aba.
9. **Animação da troca de aba** (pedido de 2026-12-09): "adcione uma animaçao ao trocar de pagina deslisando, deixe mais "no flow" algo que seja bonito de ver e suave".
10. **App mais limpo e o carro na hora** (pedido de 2026-12-09): "a aba cardex(landing page) esta bugada com o modelo demorando para aparecer, e tambem retire os suminagashis das abas iniciais. deixe somente para as insignias, raridades e o carro do mostruario, assim o aplicativo fica mais clean". Substitui o fundo de tinta no Perfil e na Coleção (item 4) e a tinta na tela Cardex inteira (item 7).
11. **Doze carros no mostruário** (pedido de 2026-12-09): "adicione esses carros no mostruário", com as fotos e a lista (seção 10.2).
12. **Pontos soltos na troca e tinta mais viva** (pedido de 2026-12-09): "quando a troca do carro é feita pode soltar alguns pontos a mais para fora que desaparecem em breve, tudo muito sutil, nada extremo. tambem deixe os suminagashis de tras com uma movimentaçao maior, mais rapidos para nao dar a impressao de estarem parados". Os pontos soltos estão na seção 10.4; o balanço da tinta, na 11.4.
13. **Nome no perfil e foto que não some** (pedido de 2026-12-09): "no perfil e no supabase adicione Nome para cada individuo, para nao chamarmos pelo email. Tambem coloque a foto no supabase, ja que toda vez que saio do app e volto a foto some. tambem retire o texto 'Capturas salvas na nuvem' da aba perfi". Detalhes na seção 11.4 (foto de perfil e nome).
14. **Logotipo de cada marca, em cinza** (pedido de 2026-12-09): "na aba coleçao, coloque as fotos de cada mraca. Porem elas devem ser estar em preto e branco ou cinza". Entre foto e logotipo, ele escolheu "O logotipo", e depois mandou os 15 arquivos (PNG com fundo transparente, um por marca). Detalhes na seção 11.4 (logotipos das marcas).
15. **Trocar a foto ou sair na tela da foto** (pedido de 2026-12-09): "na pagina da foto 1, adicione as opçoes 'retirar a foto' 'voltar ao menu'". No mesmo pedido: "quando aberto o card do carro os suminagashis não estão aparecendo, arrume". Detalhes na seção 11.4 (tela da foto).
16. **Deletar uma captura no card** (pedido de 2026-12-09): "a tinta esta aparecendo normalmente, crie a opçao de deletar foto quando clico no card". Assim, a tinta do item 15 já aparecia e nada foi mudado nela. Entre apagar só a foto e apagar a captura inteira, ele escolheu "A captura inteira". Detalhes na seção 11.4 (deletar foto).
17. **Botão de deletar e foto maior** (pedido de 2026-12-09, depois de ver o item 16): "crie um botao de deletar a foto, embaixo de todas as informaçoes do card, quando clico no card quero que abra a foto maior. tambem os suminagashis sumiram do card novamente". Detalhes na seção 11.4 (deletar foto, e tinta dos cards).
18. **Showroom no lugar dos badges, e a cena sem o contador** (pedido de 2026-12-09, com duas imagens): "na foto 1 retire esse numero circulado em vermelho" (o "5 / 14" no canto da cena) e "vamos retirar essas badges por agora, nesses quadrados vamos deixar um showroom, aonde o usuario pode colocar cards nesses quadrados, ele que escolhe o card que fica em cada quadrado e quando clica ele pode acessar o card, tambem tendo a opçao de retirar veiculo da showroom de cards ou trocar por outro". Perguntado sobre o toque num card da showroom, escolheu "Abre o card direto": trocar e retirar ficam em segurar o dedo no card. Detalhes na seção 11.4 (showroom e legenda da cena).
19. **Tela inicial só com o essencial** (pedido de 2026-12-09, com duas imagens): "deixe a pagina inicial como na imagem, retire tudo da segunda imagem, ja que ja existe uma pagina inteira dedicada a isso ela nao precisa estar na inicial". A tela Cardex ficou com a cena, CAPTURAR, o progresso geral e a showroom. Saíram as abas Marcas e Coleções com a lista (elas estão na aba Coleção) e a linha que explicava o toque e o segurar na showroom, que aparecia no alto da segunda imagem.
20. **Tela inicial sem rolar** (pedido de 2026-12-09): "suba um opuco tudo na pagina cardex, para que nao tenha como scrollar para baixo". Detalhes na seção 11.4 (legenda da cena e tela sem rolar).
21. **Carros da cena em ordem aleatória** (pedido de 2026-12-09): "deixe a ordem dos carros que aparecem na aba inicial aleatoria". Detalhes na seção 10.2 (ordem sorteada).
22. **Mais marcas, com logotipo em cinza** (pedido de 2026-12-09, com uma pasta de 46 logotipos): "vamos adicionar mais veículos, vou te mandar uma pasta com as logos das marcas que vão ser adicionadas. primeiro veja todas e divida por grupo, para colocarmos que nem as ultimas, depois coloque as marcas no padrão preto e branco na coleção." Os lotes e as escolhas estão na seção 8; os logotipos, na 11.4.
23. **Menos opções para registrar** (pedido de 2026-12-09): "esta muito difícil o uso do app para registrar devido a quantidade de opçoes que tem [...] o 917 por exemplo viraria somente um ou 2, os carros de corrida e a versão streetlegal. Vamos tentar diminuir a quantidade de opçoes para facilitar um pouco para o usuário." A regra, a coluna IDs antigos e a busca pelos IDs estão na seção 8.
24. **Mais carros, inclusive populares** (pedido de 2026-12-09): "adicione mais carros, como mazda mx3, mitsubishi galant. esta com pouquissimos carros agora, tente evitar um pouco das 1000 versoes por carro porem adicione quase que sempre uma versao." Entre só esportivos, esportivos e carros com apelo, ou também clássicos populares, ele escolheu "Também clássicos populares"; e quis os SUVs esportivos nas 15 marcas antigas. Detalhes na seção 8 (Mais carros, não só esportivos).
25. **Total do perfil igual ao da tela inicial** (pedido de 2026-12-09): "quando uma captura é apagada nao atualiza o total de capturas na aba perfil. eu capturei 4 e apaguei um, na primeira aba mostra 3, e na total de capturas no perfil tem 4, deixe 3 como na primeira aba". As duas telas já liam as mesmas capturas, e apagar já atualizava as duas; a diferença era a conta. A tela inicial conta versões capturadas, e o perfil contava fotos, inclusive foto repetida do mesmo carro e captura fora do catálogo. Agora o "Total de capturas" do perfil é o número de versões capturadas, o mesmo da tela inicial. As capturas fora do catálogo continuam na lista do perfil, mas não somam no total.

### 11.3 Abordagens consideradas
- **Material das superfícies.** (A) `BlurView` do `expo-blur` com um véu translúcido por cima: igual em qualquer iOS, com o tom escolhido pelo tema do app. **Escolhida.** (B) `GlassView` do `expo-glass-effect` (o Liquid Glass de verdade): só existe do iOS 26 em diante e segue o tema do sistema, não o do app. Fica para depois, trocando um arquivo (`src/components/Glass.tsx`). (C) Só transparência, sem desfoque: não atende ao pedido.
- **Tema.** (A) Um `ThemeProvider` com `useTheme()` e estilos por tema; todo componente lê as cores do tema. **Escolhida**, porque o usuário alterna dentro do app. (B) Cores dinâmicas do sistema (`DynamicColorIOS`): só iOS e não cobre os desenhos do Skia.
- **Suminagashi dos fundos.** (A) O shader dos anéis que os cards usavam, `src/ink/inkShader.ts` (os anéis em área, com o ruído e o balanço do portfólio; removido quando os cards também passaram às chapas). Foi a primeira escolha, mas ele desenha anéis limpos, e o Gabriel pediu os formatos do portfólio, com duas imagens de lá: faixas longas e sinuosas, fios paralelos, dobras, caudas finas e pontos soltos. (B) Rodar a simulação de partículas do portfólio no aparelho: não dá no Expo Go (o Skia não tem o transform feedback do WebGL2, e em JS seriam dezenas de milhões de contas de ruído). (C) Rodar a mesma simulação, com a matemática e os números do portfólio, uma vez no computador (`npm run ink:build`), gravar onde cada ponto parou em chapas (`src/ink/plates/`) e, no app, desenhar a chapa com o balanço do portfólio. **Escolhida em 2026-12-09** para o Perfil, a Coleção e os cards. O que se perde ali: a gota abrindo ao vivo. A tinta já aparece marmorizada e só balança, que é o que o portfólio mostra com a água assentada.
- **Tinta ao vivo da tela Cardex** (etapa 7). (A) Uma chapa que só balança, como nos outros fundos: não se move como no portfólio, que é o pedido. (B) A simulação inteira no aparelho, desde a primeira gota: o aquecimento de 4,5 s do portfólio custaria segundos de CPU a cada abertura. (C) Partir de uma chapa gravada no instante em que a página do portfólio aparece (a corrente de gotas já aberta) e continuar a simulação no aparelho, em JavaScript, só enquanto a água se mexe: a gota principal abre ao vivo, o fluxo marmoriza e assenta, e depois só o balanço. **Escolhida.** A conta que deixava a ideia (B) da linha de cima impossível fica pequena porque o ruído é calculado numa grade de 16 pontos e interpolado, e porque é uma tela só, com cerca de 27 mil pontos de tinta. (D) A simulação na GPU, como no portfólio: o Skia não tem o transform feedback do WebGL2.

- **Animação da troca de aba** (etapa 9). (A) Só a transição do navegador de abas ao soltar o dedo: suave, mas a página fica parada enquanto o dedo anda, e o "flow" some. (B) Trocar as abas por um paginador (as três telas lado a lado, numa rolagem horizontal): segue o dedo à perfeição, mas substitui o navegador de abas do expo-router, monta as três telas de uma vez e mexe no gesto de toda a navegação. (C) A página segue o dedo na thread de interface (Reanimated, que o projeto já usa) e, ao soltar, o navegador de abas faz a troca com um movimento próprio, no mesmo tempo e na mesma curva; a pílula da barra desliza junto. **Escolhida:** dá a sensação de arrastar a página sem trocar o navegador, e o toque na barra ganha o mesmo movimento.

### 11.4 Como fica (escolhas do Claude, o Gabriel não comentou)
- **Painel de captura:** um painel que sobe de baixo (`Sheet`), com as duas opções e o aviso de permissão negada com "Abrir Ajustes". "Importar da biblioteca" usa a galeria de fotos, que é o fluxo que o app já tem; o app Arquivos pediria uma biblioteca nova (`expo-document-picker`) e ficou de fora.
- **Showroom** (item 18; até ele, aqui ficavam os badges: um espaço vazio por coleção, sem regra de conquista, e eles saíram da tela). Quinze espaços na tela Cardex, cinco por linha no celular, no lugar dos badges (`src/showroom/`). Só entram cards que o usuário capturou, e cada card fica em um espaço só. O espaço vazio é tracejado, com um "+"; tocar nele abre a lista dos cards do usuário que ainda não estão na showroom, do capturado mais recente para o mais antigo, com a foto e a raridade. O espaço com card mostra a foto mais recente do carro, com a borda na cor da raridade (a primeira cor, no Mítico). Tocar abre o card; segurar abre "Trocar por outro" e "Retirar da showroom" (no VoiceOver, a ação "Trocar ou retirar"). Até o item 19, uma linha embaixo dos espaços explicava o toque e o segurar; ela saiu com o resto da segunda imagem do Gabriel, e o segurar ficou sem aviso na tela (o VoiceOver ainda o anuncia). Um card que o usuário não tem mais (a captura foi apagada) deixa o espaço vazio. O nome é marca, modelo e versão, sem repetir o modelo ("Ferrari F40", e não "Ferrari F40 F40"). **Onde fica guardada:** um serviço novo no `ServicesProvider` (`showroom`). No modo local, no AsyncStorage; no modo nuvem, nos dados do usuário no Supabase Auth (`user_metadata.showroom`, 15 IDs ou vazios), como o nome e a foto de perfil, sem tabela nem SQL novo. A mudança aparece na hora; se não der para guardar, o espaço volta ao que era e aparece um aviso. Se a showroom não carregar, os espaços não respondem (guardar por cima de uma showroom que não foi lida apagaria a de verdade) e o botão "Carregar de novo" tenta outra vez.
- **Legenda da cena** (item 18): só o nome e a classe do veículo. O contador de posição no ciclo ("5 / 14") saiu.
- **Tela Cardex sem rolar** (item 20). Tudo sobe: o alto da cena fica escondido (`SCENE_CROP_TOP`, 44 de 330 unidades, só céu vazio e o começo do esmaecimento da tinta; o carro mais alto começa em 64), e o botão CAPTURAR fica mais junto da cena e do progresso (8 pontos em cima, nada embaixo, contra 24 e 8). Por dentro da janela, a cena e a tinta continuam com o tamanho inteiro. A página não tem mais o "elástico" do iOS quando cabe na tela (`bounce` no `Screen`); só rola se não couber. **Pela conta com as medidas do código:** no iPhone do Gabriel (428 × 926 ou 430 × 932, pelo print) sobram 23 ou 13 pontos; num iPhone de 390 × 844 faltam 10 pontos e a página ainda rola um pouco.
- **Aba Coleção:** rota `(tabs)/catalog` (para não confundir com `collection/[id]`). Um seletor Marcas / Coleções / Busca no topo e os cartões embaixo; o cartão leva às telas de marca e de coleção que já existem, e o resultado da busca leva ao card do carro ou à marca. A busca nova ordena por relevância (termo no começo de uma palavra antes de pedaço de palavra) e avisa quando corta a lista. Desde o item 23, ela também acha o carro pelos IDs dele e das versões juntadas nele, depois dos que casam pelo nome (seção 8).
- **Foto de perfil:** um serviço novo no `ServicesProvider` (`profilePhoto`). No modo local, arquivo na pasta do app e caminho no AsyncStorage. No modo nuvem, o mesmo bucket `sightings` do Supabase, em `<usuário>/avatar-<momento>.jpg` (as políticas já liberam ler, enviar e apagar dentro da pasta do usuário; não há migration nova). **Desde o item 13**, o caminho da foto também fica nos dados do usuário no Supabase Auth (`user_metadata.avatar_path`), e é por ele que o app acha a foto ao abrir. Antes, o app listava a pasta do usuário, e o Gabriel via a foto sumir toda vez que saía e voltava; a causa exata não foi confirmada (sem acesso aos logs do iPhone nem ao painel do Supabase), mas a listagem era a única parte nunca conferida no Supabase de verdade, e qualquer erro ali deixava o avatar padrão sem aviso. A listagem ficou só para achar fotos enviadas antes da mudança (e o caminho é guardado na primeira vez). Se o caminho não puder ser guardado, a foto enviada é apagada e a anterior continua. Se a foto não carregar, o perfil avisa ("Não foi possível carregar a foto de perfil.").
- **Nome** (item 13). Cada pessoa tem um nome, e o app a chama por ele: no perfil, o nome fica no lugar do e-mail, que desce para uma linha menor e apagada. Tocar no nome (ou em "Adicionar nome", enquanto não houver) abre um painel com o campo e "Salvar". De 1 a 40 caracteres, sem espaços nas pontas nem repetidos. No modo nuvem, o nome fica nos dados do usuário no Supabase Auth (`user_metadata.name`, sem migration nova); no modo local, com o usuário no aparelho. O nome também vai junto com o último usuário guardado, para o app abrir com ele sem internet. O cadastro não pede o nome (escolha do Claude): quem já tem conta adiciona no perfil. O texto "Capturas salvas na nuvem" (ou "só neste aparelho") saiu do perfil.
- **Logotipos das marcas** (item 14). Na aba Coleção, o cartão de cada marca mostra o logotipo no meio, com o nome pequeno embaixo, junto do progresso; os cartões das coleções continuam só com o nome grande. O logotipo tem uma cor só, a cinza do tema (`logo`: `#AEAEB2` no escuro, `#48484A` no claro), para a cor continuar só na raridade. Como vários logotipos são coloridos, a conversão põe o desenho na transparência: as partes escuras ficam cheias e as claras ficam vazadas, mas sem sumir (22%), com o brilho esticado em cada logotipo; assim o cavalo da Ferrari aparece sobre a placa, as letras da Bugatti dentro do oval e o "Ford" dentro da elipse. Todos os logotipos ocupam a mesma área no cartão, para um escudo alto não parecer maior que um nome comprido. A Mercedes-AMG fica só com a estrela, porque o arquivo traz "Mercedes-Benz" embaixo (escolha do Claude). Os originais (de terceiros) ficam em `logos/fontes/<id da marca>.png`, fora do git; `npm run logos:build` grava os cinza em `assets/logos/` e o índice `src/catalog/brandLogos.ts`. Marca sem logotipo mostra o cartão só com o nome, como antes. **Desde o item 22**, as 61 marcas têm logotipo: os 46 novos passaram pela mesma conversão, e o `logos:build` só aceita arquivo de marca que está no catálogo.
- **Tela da foto** (item 15). Embaixo da foto, dois botões lado a lado. Com foto da câmera, "Retirar a foto" volta para a câmera, que traz a foto nova de volta para esta tela. Com foto da galeria, o botão se chama "Trocar a foto" (escolha do Claude: "retirar" não serve para foto da galeria) e abre a galeria de novo, trocando a foto aqui mesmo. O carro escolhido continua escolhido. "Voltar ao menu" sai sem salvar nada e volta para a tela Cardex, sem pedir confirmação.
- **Deletar foto e foto maior** (itens 16 e 17). No card aberto, tocar na foto grande abre a foto em tela inteira (`PhotoViewer`), com a data e a origem, "Deletar foto" e "Fechar"; tocar numa linha da lista "Capturas" abre a foto daquela captura. No fim do card, depois das capturas, um botão "Deletar foto" apaga a foto que está no card (a mais recente). Os dois "Deletar foto" pedem confirmação (`DeleteCaptureConfirm`), com "Cancelar" e "Deletar" e o aviso "Não dá para desfazer"; se for a única captura do carro, o aviso diz também que ele volta a "???" e sai do progresso. Apaga a captura inteira, foto junto. No modo nuvem, apaga primeiro a linha em `public.sightings` e depois a foto no bucket. Se a foto não sair, sobra só o arquivo. Uma captura que já não existe (apagada em outro aparelho) conta como apagada. **Precisa de uma migration nova**, `supabase/migrations/20261209093000_sightings_delete_own.sql` (permissão de apagar e a política "cada um apaga só as suas"), que o Gabriel roda uma vez no SQL editor do painel. Sem ela, o banco recusa com o erro 42501 (permissão negada), e o app avisa "O Supabase ainda não deixa apagar capturas: falta rodar o SQL de permissão no painel." (a primeira versão supunha que o banco só não apagaria nada, e mostrava o aviso de conexão; o Gabriel viu isso no iPhone). Com a permissão mas sem a política, o banco não apaga nada, e o app confere e dá o mesmo aviso. Sem rede, o aviso é "Não foi possível deletar a foto. Verifique a conexão e tente de novo." e a captura continua; no Expo Go, o erro técnico aparece embaixo do aviso. A foto em tela inteira não tem zoom de pinça. A tela inteira, a confirmação e os textos são escolhas do Claude.
- **Tema:** não havia mecanismo de tema no app (só o escuro). Entra um seletor "Aparência" (Escuro / Claro) no Perfil, entre "Fora do catálogo" e "Sair", salvo no AsyncStorage; o padrão continua escuro.
- **Navegação:** barra de abas flutuante, arredondada e com desfoque. Como ela fica por cima do conteúdo, as telas das abas ganham espaço no fim.
- **Fundo de tinta:** removido na etapa 10. As abas não têm tinta de fundo; o Perfil e a Coleção ficam só com o fundo do tema. As chapas `perfil` e `colecao` e o `InkBackdrop` saíram do código.
- **Chapas de tinta:** `scripts/ink/` é o motor do portfólio (`src/ink/engine.ts` de lá) reescrito em TypeScript: a gota que empurra a tinta conservando a área, o perfil dos anéis, o halo e os respingos, a corrente de gotas da página, o fluxo de ruído que marmoriza e assenta em 6 s. Cada chapa roda a sequência de abertura do portfólio e mais dois "gestos" (o fluxo acorda e assenta de novo, como quando alguém mexe na água de lá), porque é depois deles que a tinta fica como nas imagens do Gabriel. A densidade é a do portfólio no desktop (36) e o ponto tem 1,3 ponto de tela. A tinta é encolhida para caber no celular (0,36 no mostruário; 0,45 nos antigos fundos do Perfil e da Coleção). A semente de cada chapa escolhe a corrente de gotas e o trecho da água. No app, os pontos da chapa são desenhados uma vez numa imagem e um shader só aplica o balanço e a cor do tema.
- **Tinta dos cards** (o Gabriel pediu em 2026-12-09, respondendo "Nos cards também"): a tinta em volta da foto, no quadro da grade e no card aberto, também vem de chapas, uma composição por raridade em dois tamanhos (`quadroComum`…`cardMitico`; o card aberto tem mais pontos, não pontos maiores). Cada card mostra 700 px do portfólio de largura, com três gotas marmorizadas; o Mítico tem quatro, uma por cor. A raridade decide a quantidade de tinta (densidade de 25 a 44, contra 36 nos fundos, e ponto de 1,24 a 1,5 ponto de tela), a cor e a vida do balanço (o dos cards, mais vivo que o da página do portfólio). Como a composição é uma só por raridade, cada card vira a chapa de um jeito (quatro giros e o espelho de cada um) e começa o balanço num momento seu. Nos cards a tinta é desenhada com todos os pixels do aparelho, a 30 quadros por segundo, e só nos cards visíveis. **Sumiço no card aberto** (itens 15 a 17): no iPhone, a tinta do card aberto às vezes some e volta depois de o app recarregar; a causa não foi achada. Desde o item 17, uma chapa que falha ao ser desenhada não fica guardada (tenta de novo na próxima vez que o card abre), e no Expo Go a própria caixa mostra "Tinta: <motivo>" quando a tinta falta por falha. **O que se perde:** a tinta do card não abre mais ao entrar na tela (a gota que se expandia em 0,8 s e as gotas d'água); ela já aparece marmorizada e só balança. O chão do mostruário ficou com os anéis em movimento até o Gabriel pedir a tinta ao vivo no lugar deles (etapa 7).
- **Tinta ao vivo do mostruário** (etapa 10; antes, na etapa 7, ela cobria a tela Cardex inteira, com a chapa `cardex` de dez gotas). Um `LiveInkBackdrop` na caixa da cena (390 × 330, escalada pela largura), atrás do carro, e que rola junto com a página, como a tinta do portfólio. A chapa `mostruario` traz três gotas da corrente já abertas (3.786 pontos, contra 22.777 da tela inteira) e, 400 ms depois de a água começar, a gota principal abre atrás do carro: a silhueta esconde o meio e os anéis saem em volta e por baixo dele, como um chão de tinta. Nas bordas de cima e de baixo a tinta some no fundo (do alto até 10% da altura e de 78% até o pé). A opacidade é a do tema mais 0,15, porque a tinta é o destaque da cena. **A água só começa depois do primeiro quadro do carro** (`DotScene` avisa com `onShown`, dois quadros depois de montar): com a tinta na tela inteira, a simulação deixava o JavaScript ocupado 40% do tempo nos primeiros 3 s (passos de até 73 ms, medidos no Node sem JIT), bem quando a cena montava, e o Gabriel viu o carro demorar a aparecer. Na caixa da cena, 12% do tempo e passos de até 34 ms. Com a cena fora da vista (página rolada, painel de captura aberto), a tinta para. Toque e rolagem como antes: o toque solta a gota onde o dedo tocou, agora em pontos da caixa. **Insígnias:** saíram da tela Cardex no item 18 (a showroom ficou no lugar delas). A simulação (`src/ink/liveInk.ts`) roda na thread do JavaScript só enquanto a água se mexe, no ritmo que ela pede: 30 quadros por segundo com uma gota abrindo e menos à medida que assenta, até parar de vez. A rolagem acorda a água (até 35% do fluxo a 2.200 pontos por segundo) e o toque solta uma gota de 0,7 a 1,3 do tamanho comum. Cada quadro vira uma imagem de um canal (`liveRaster.ts`), que o shader das chapas balança e tinge com a cor do tema. Fora da tela, com o app em segundo plano ou com "reduzir movimento", ela para; com "reduzir movimento", a gota principal já aparece aberta, como no portfólio. **Diferenças do portfólio:** lá a corrente de gotas desce a página inteira e passar o ponteiro sopra a água; aqui a tinta fica só em volta do carro (o pedido de um app mais limpo) e não há sopro (é do mouse; no toque, o dedo que arrasta rola a página).
- **Balanço da tinta do mostruário** (etapa 12). Depois de assentar, a tinta só balança pelo shader, e com o balanço do portfólio ela andava em média 0,37 ponto de tela por segundo: parecia parada. O mostruário agora tem um balanço próprio (`showcaseSway`, números em `SHOWCASE_SWAY`, `src/ink/plate.ts`): 1,6 vez mais longe, em ondas 1,5 vez menores (cada parte da caixa anda para um lado) e com o tempo do ruído 8 vezes mais rápido. Dá uns 5 pontos por segundo, com no máximo 12 pontos de deslocamento; a borda da imagem da tinta cresce junto para nada ser cortado. Os cards continuam com o balanço deles. O custo não muda: o balanço é só o shader, e a simulação continua parando quando a água assenta.
- **Deslizar entre as abas** (etapa 8): um gesto de arrastar na horizontal (`src/navigation/TabSwipe.tsx`) troca para a aba vizinha quando passa de 56 pontos ou é um arremesso rápido; arrasto vertical continua sendo rolagem. Regras em `src/navigation/swipeRule.ts`.
- **Animação da troca de aba** (etapa 9). Enquanto o dedo anda, a página vai junto, a 60% da velocidade dele, e some e encolhe um pouco (até 65% de opacidade e 96,5% do tamanho com meia tela de caminho). Na primeira e na última aba, puxar para o lado sem vizinha só estica a página, cada vez menos, até 7% da largura. A pílula da barra acompanha o dedo da aba atual até a vizinha. Ao soltar, se troca: a página que sai ainda anda 8% da largura no sentido do dedo enquanto some; a próxima entra pelo outro lado, de 22% da largura, crescendo de 96% até o tamanho normal; as duas se cruzam quase apagadas (30% de opacidade no meio do caminho), para os textos não se embolarem. Tudo em 420 ms, numa curva que sai rápida e pousa devagar (cubic-bezier 0,22 1 0,36 1). Se não troca, a página e a pílula voltam com uma mola macia, sem quicar. O toque na barra usa o mesmo movimento. Com "reduzir movimento", a página não segue o dedo e a troca só esmaece, como antes. Os números ficam em `FLOW` (`swipeRule.ts`); a troca do navegador em `tabFlow.ts`; a página que segue o dedo em `TabPage.tsx`, por dentro do `Screen` das abas.
- **Troca automática do mostruário:** a cada 7 s, só com a tela em foco, a cena à vista e o app aberto. Com "reduzir movimento" ligado não há troca automática (a troca sem animação seria um corte seco); o toque continua trocando.
- **Desktop:** a grade usa mais colunas em telas largas. O app não foi rodado na web: os desenhos do Skia precisam de uma preparação própria para o navegador, que este projeto não tem.

### 11.5 Riscos
- **Visual só conferido por teste e por compilação.** Não há simulador de iOS nesta máquina: espaçamentos, desfoque e contraste precisam do olho do Gabriel no iPhone.
- **Biblioteca nova:** `expo-blur` (incluída no Expo Go, instalada com `npx expo install`). O servidor do Expo aberto pode precisar ser reiniciado para enxergá-la.
- **Foto de perfil e nome na nuvem:** escritos contra as políticas do arquivo de migration e a API do Supabase Auth; não foram testados no projeto real do Supabase. Para conferir no painel: Authentication → Users → o usuário → `raw_user_meta_data` (`name` e `avatar_path`), e Storage → `sightings` → a pasta do usuário (`avatar-*.jpg`).
- **Tinta ao vivo no iPhone:** o custo foi medido no Node sem JIT (o que mais se parece com o Hermes), não no aparelho: na caixa do mostruário, 12% do JavaScript nos primeiros 3 s e passos de até 34 ms. Se o iPhone engasgar, os botões são a densidade da chapa e o ritmo máximo (`FASTEST` em `liveInk.ts`).
- **O carro demorando a aparecer não foi reproduzido no iPhone.** O servidor do Expo recusa a conexão de depuração sem autorização, então a causa foi medida no computador: a tinta da tela inteira ocupando o JavaScript enquanto a cena montava. Se o carro ainda demorar, o próximo suspeito é a própria cena ao montar (as 5.000 transformações dos pontos e os arrays grandes mandados para a thread de interface).

### 11.6 Pronto quando
1. Cada etapa de 11.2 está no app, na ordem pedida, com `npx jest` e `npx tsc --noEmit` passando ao fim de cada uma.
2. A câmera e a galeria continuam levando ao registro da captura; as capturas antigas continuam aparecendo.
3. O tema claro e o escuro valem para todas as telas e a escolha sobrevive a fechar o app.
4. A tinta do mostruário abre e marmoriza ao vivo atrás do carro, só depois de o carro aparecer, responde ao toque na cena e à rolagem, e assenta sem parecer parada (continua balançando); a troca de carro solta alguns pontos que somem logo; as abas não têm tinta de fundo; deslizar para os lados troca de aba, com a página seguindo o dedo e a pílula da barra deslizando junto.
5. O Gabriel conferiu no iPhone.

## 12. Nível e XP **[decidido em 2026-12-09]**

### 12.1 Intenção
O pedido do Gabriel, nas palavras dele: "tambem quero aplicar um sistema de nivel, aonde cada raridade de veiculo ira dar uma quantia de xp. os niveis terao marcos, por exemplo 0 a 10 usa o suminagashi de comum e quando estiver com o nivel mais raro o suminagashi da categoria mais rara, como uma borda do nivel." No mesmo pedido vieram os amigos ("mandar pedidos de amizade ou seguir uma outra conta, aonde podera ver os cards dela"), com a saída: "se a do amigo for muito complicado por agora pode começar somente pelo nivel". Os amigos ficam para um passo posterior (seção 2).

A borda é a identidade do nível: quem olha o perfil vê de longe até onde a pessoa chegou, "quase como league of legends, aonde voce ganha bordas por nivel". E as bordas mais raras dizem também que a pessoa pegou carros daquela raridade, e não só acumulou fotos.

### 12.2 O que o Gabriel decidiu
1. **Cada raridade dá uma quantia de XP; o XP dá o nível; a cada faixa de nível, uma borda** com a tinta suminagashi de uma raridade, da Comum até a Mítica. As faixas são as dele, de 10 em 10: 0 a 10 Comum, 11 a 20 Rara, 21 a 30 Épica, 31 a 40 Lendária, 41 a 50 Exótica e, do 51 em diante, Mítica.
2. **A borda mostra o nível e troca sozinha**, "sem a opçao de escolha": não há tela para escolher outra borda.
3. **As bordas raras pedem carros da raridade delas.** "ainda precisa de um numero de xp para avançar de nivel, coloque ter um veiculo daquela raridade como um requisito, enquanto nao pegar nao ira liberar a borda. digamos que o usuario esta nivel 51, mas nao conseguiu algum carro da raridade da borda anterior a liberada na 40, ele continua na borda do 30, Mas se ele conseguir a borda do 50 ele libera a borda 50." Depois, sobre quantos carros: "precisa de 4 epicos para se obter a borda epica,e vai dimindo até para a ultima borda so precisar 1 daquela raridade". Os números da Rara, da Lendária e da Exótica seguem essa escada (escolha do Claude, mostrada a ele, que seguiu adiante sem objeção):

   | Borda | A partir do nível | Versões diferentes da raridade |
   |---|---|---|
   | Comum | 0 | nenhuma |
   | Rara | 11 | 5 Raras |
   | Épica | 21 | 4 Épicas |
   | Lendária | 31 | 3 Lendárias |
   | Exótica | 41 | 2 Exóticas |
   | Mítica | 51 | 1 Mítica |

   A borda é a mais alta em que a pessoa cumpre as duas condições, o nível e os carros. Uma borda pode ser pulada: no exemplo dele, no nível 51 sem os Exóticos e com um Mítico, a borda é a Mítica.
4. **Ritmo médio:** entre três ritmos, ele escolheu "Uns 300" carros diferentes até o nível 51, numa mistura comum de rua.
5. **Onde o nível aparece:** "Perfil e aviso". No perfil, a borda, o nível, a barra de XP e o que falta; e um aviso no card que abre logo depois de registrar. A tela inicial fica de fora: ela foi ajustada para caber sem rolar (11.2, item 20).
6. **Como construir:** ele respondeu "Pode seguir" às duas escolhas de 12.3.

### 12.3 Abordagens consideradas
- **De onde vem o XP.** (A) Calcular na hora, a partir das capturas que o app já carrega (`useCardexData().captured`, com os IDs de hoje): nada novo no Supabase, apagar uma captura baixa o XP na hora, e o nível de um amigo, no futuro, sai das capturas dele pela mesma conta. **Escolhida.** Consequência: mudar a raridade de um carro no CSV muda o XP de quem tem esse carro, para cima ou para baixo, e o catálogo inteiro ainda é rascunho (seção 8). (B) Guardar o XP no Supabase e somar a cada captura: o número pode se desencontrar das capturas (apagar, juntar versões, raridade nova no CSV) e precisaria de SQL novo. Descartada.
- **Desenho da borda.** (A) A tinta dos cards da raridade (`Suminagashi`, a mesma chapa em pontos que já balança nos quadros), recortada num círculo em volta da foto de perfil: nada novo para gerar. **Escolhida.** (B) Uma chapa nova, feita para anel, pelo motor do portfólio (`npm run ink:build`): pode ficar mais "anel", mas leva mais tempo e uma rodada de ajuste no iPhone. Fica para depois, se a (A) não ficar boa. (C) Só um traço colorido: não é suminagashi. Descartada.

### 12.4 Como fica (escolhas do Claude, o Gabriel não comentou)
- **XP por versão, pela raridade:** Comum 10, Rara 20, Épica 40, Lendária 80, Exótica 160, Mítica 320. Cada raridade vale o dobro da anterior. A primeira proposta (10, 25, 60, 150, 400 e 1.000) fazia um Mítico valer 100 Comuns; com a borda presa aos carros, a raridade já pesa na borda e não precisa pesar tanto no XP. Mostrado ao Gabriel, que seguiu adiante sem objeção.
- **Curva:** o XP acumulado para chegar ao nível *n* é 2 × *n*². O nível começa em 0 e não tem máximo; do 51 em diante a borda continua Mítica e o número segue. Marcos: nível 1 com 2 XP, 11 com 242, 21 com 882, 31 com 1.922, 41 com 3.362 e 51 com 5.202. Com o catálogo inteiro (1.643 versões), 119.060 XP, o nível 243. Numa mistura de rua (65% Comum, 25% Rara, 7% Épica, 3% Lendária, uns 16,7 XP por carro), dá uns 14 carros diferentes até o 11, 52 até o 21, 113 até o 31, 198 até o 41 e 300 até o 51. O primeiro carro já leva ao nível 2.
- **O que conta:** cada versão do catálogo conta uma vez, a mesma regra do "Total de capturas" do perfil (11.2, item 25). Foto repetida do mesmo carro, captura fora do catálogo e captura de versão que saiu do catálogo não dão XP nem contam para a borda. Uma captura de versão juntada em outra conta como a versão que ficou, com a raridade dela. Apagar a última captura de uma versão tira o XP dela e pode baixar o nível e a borda na hora.
- **Só a raridade exata conta para a borda:** um Mítico não conta como Exótico. É o "ter um veículo daquela raridade" do pedido.
- **A borda Comum não pede carro**, para quem acabou de criar a conta já ter uma borda.
- **A borda no perfil:** a tinta do card da raridade da borda (`Suminagashi`, chapa do tamanho de quadro) num círculo atrás da foto de perfil, com a foto (`Avatar`) no miolo. A tinta dos cards foi feita em volta de uma foto no meio do quadro (a foto ocupa 56% do lado), então a foto fica no miolo e a tinta aparece em volta; o tamanho exato do círculo fica com o builder, para conferir no iPhone. A tinta balança, como nos cards visíveis, e para com "reduzir movimento". No modo claro ela mantém a cor da raridade, como os cards (só a tinta de fundo fica cinza). Na Mítica, as quatro cores. Tocar na foto continua abrindo o painel da foto de perfil. O VoiceOver lê a foto como "Foto de perfil, borda Épica" (ou o equivalente).
- **O bloco do nível no perfil**, entre a conta e o "Total de capturas": "Nível 12" em destaque e o nome da borda ("Borda Épica"); uma barra com o XP dentro do nível (no nível 12, que vai de 288 a 338 XP: "30 de 50 XP" e "faltam 20 para o nível 13"); e o que falta para as bordas acima da atual: cada uma cuja faixa o nível já alcançou, com os carros que faltam ("Borda Lendária: 1 de 3 Lendárias"), e a próxima pela faixa, com o nível e os carros ("Borda Exótica: nível 41 e 2 Exóticas"). Com a borda Mítica, nada falta e a linha some. A barra é na cor do texto do tema, sem cor de raridade (a cor aparece só na tinta). Sem nada carregado (carregando ou com erro), o nível mostra "—", como o total.
- **O aviso no card**, logo depois de registrar uma captura do catálogo: no alto do card que abre, "+40 XP · Nível 12", ou "+40 XP · Subiu para o nível 12" quando o nível sobe; se a borda mudou, uma segunda linha, "Nova borda: Épica". Se a versão já estava na Cardex, "Já estava na sua Cardex: sem XP novo". O aviso fica no card até sair dele; abrir o mesmo card depois não o mostra. Captura fora do catálogo continua indo para o perfil, sem aviso. A conta é feita na tela de registro, antes de salvar (as capturas de antes mais a versão escolhida), e vai para o card junto com a navegação; assim o aviso não depende de a lista de capturas já ter atualizado. Se as capturas ainda não tinham carregado na tela de registro (ou a carga falhou), não há aviso: a conta sobre uma lista vazia anunciaria nível e borda errados. Se a captura recém-feita for apagada no próprio card, o aviso some.
- **Onde fica a regra:** um módulo puro, `src/progress/level.ts`, com TDD: XP de uma versão, XP total, nível e progresso dentro dele, a borda e o que falta para as próximas, e o ganho de uma captura nova. As telas leem tudo por um gancho sobre `useCardexData`; nada passa pelo `ServicesProvider` além do que já passa.
- **Amigos, no futuro:** como o XP sai das capturas, o nível e a borda de um amigo saem das capturas dele pela mesma regra. Nada do nível precisa ir para o banco agora.

### 12.5 Riscos
- **A borda não foi vista num iPhone.** A tinta dos cards foi composta para um quadrado; recortada num círculo, pode ficar pouca tinta à vista ou cortada nos cantos. Se não ficar boa, o caminho é a chapa própria de anel (12.3, B).
- **O XP muda quando o catálogo muda.** O catálogo inteiro é rascunho (seção 8): a revisão do Gabriel vai mexer em raridades e, com elas, no XP, no nível e na borda de quem já tem os carros.
- **A tinta do card aberto às vezes some** (11.4, tinta dos cards), sem causa achada. A borda usa a chapa menor, a dos quadros da grade, que não mostrou o problema.

### 12.6 Pronto quando
1. `npx jest` e `npx tsc --noEmit` passam, com as regras de `src/progress/level.ts` testadas.
2. O perfil mostra a borda em volta da foto, o nível, a barra de XP e o que falta para as próximas bordas.
3. Apagar uma captura baixa o XP na hora (e o nível e a borda, quando for o caso).
4. Registrar uma captura do catálogo abre o card com o aviso de XP.
5. O Gabriel conferiu no iPhone.
