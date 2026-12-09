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
- Amigos, ranking social ou troca de cartas. **[decidido]**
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
| **Depois** | **Revisão de UI/UX**: o Gabriel quer fazer várias mudanças na interface e na experiência depois que o app estiver funcionando (pedido de 2026-12-06; ordem a combinar). Conquistas, XP, desafios semanais, compartilhar card como imagem, comparar dois carros, mapa (só para fotos tiradas pelo app), animação de revelação, **tema claro** (fundo branco, tinta cinza). **[decidido]** | Versão completa |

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
6. **Perfil.** E-mail, total de capturas, captura mais rara, lista "fora do catálogo" e botão **Sair**.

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

- **Suminagashi:** pontos formando anéis concêntricos de tinta que se expandem e ondulam. A **intensidade** define a quantidade de pontos e a velocidade. No Mítico, os anéis alternam as cores. **Animação contínua [decidido]**, mas **só nos cards visíveis na tela [proposta, por causa de bateria e performance]**. É o mesmo conceito do suminagashi de pontos do portfólio. Se o código do portfólio estiver disponível, reaproveitar o algoritmo de lá.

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

- **Cada versão é um card.** A entrada do catálogo deixa de ser só a geração e passa a ser a **versão** (ex.: 911 "992 Carrera", "992 GT3", "992 GT3 RS"; 917 de rua e 917K de Le Mans). Cada versão tem raridade própria e conta 1 no progresso ("Porsche 12/48 versões"). No código e no banco a entrada continua se chamando `Generation`/`generation_id`, para não mexer na Fase 2; só os textos do app passam a dizer "versões".
- **Marcas do primeiro lote (15):** Porsche, Ferrari, Lamborghini, McLaren, Aston Martin, Bugatti, Pagani, Koenigsegg, Mercedes-AMG, BMW M, Audi, Nissan, Toyota, Chevrolet e Ford. Só carros esportivos (inclui carros de corrida e de rua).
- **Raridades:** os 6 nomes e cores da seção 6.4 ficam como estão.
- **Onde se edita [decidido em 2026-12-08]:** em arquivos CSV na pasta `catalogo/` do projeto, abertos no Excel: `Marcas.csv`, `Colecoes.csv` e um arquivo por marca (`Porsche.csv`, `Aston Martin.csv`). O guia de edição é `catalogo/LEIA-ME.md`. O comando `npm run catalog:import` converte a pasta em arquivos do app, `src/catalog/data/brands/<marca>.json` e `src/catalog/data/collections.json`, e um teste confere que a pasta e os dados do app estão iguais. O app continua funcionando sem internet e sem custo. A primeira ideia era uma planilha no Google Sheets; foi trocada porque o conector do Google do Claude está numa conta que não é a modkii e não dá para trocar a conta só num chat. O importador lê o CSV como o Excel em português salva (ponto e vírgula, vírgula decimal, UTF-8 ou Windows-1252) e também o do Google Sheets (vírgula).
- **Colunas do arquivo de cada marca:** Modelo, Versão, Anos, Raridade, Etiquetas, Potência (cv), 0–100 km/h (s), Vel. máx. (km/h), Unidades, Curiosidade, ID e Observações (anotações; o app ignora). Obrigatórias: Modelo, Versão, Anos e Raridade. Aceita vírgula decimal ("5,6") e ponto de milhar ("1.270"). A etiqueta da década (`anos-90`, `anos-2000`…) entra sozinha, pelo primeiro ano.
- **IDs:** `marca-modelo-versao` em minúsculas e sem acento (ex.: `lamborghini-huracan-evo`). O ID de uma versão **nunca muda** depois de criado, mesmo se o nome mudar, porque as capturas apontam para ele. Quando uma versão some, a importação para, não grava nada e diz qual é, porque as capturas dela deixam de contar; para tirar uma versão de propósito existe `npm run catalog:import:remove`. **[mudança da revisão final de 2026-12-08, mostrada ao Gabriel antes de ele aprovar a fase: antes era só um aviso no fim de uma importação que dava certo, e renomear uma linha com o ID em branco trocava o ID sem ninguém notar]**
- **Raridade no rascunho [proposta]:** o Claude usa a produção e a idade como guia: 20 mil ou mais, Comum; 5 a 20 mil, Raro; 1 a 5 mil, Épico; 100 a 999, Lendário; 10 a 99, Exótico; menos de 10, carro de corrida ou protótipo, Mítico. Carro com mais de 30 anos sobe um nível. A palavra final é do Gabriel.
- **Coleções [proposta]:** uma por década (pela etiqueta automática), "Hipercarros" (etiqueta `hipercarro`), "Carros de corrida" (etiqueta `pista`) e curadas como "Trindade dos hipercarros" (918 Spyder, LaFerrari, P1) e "Ícones dos pôsteres". O Gabriel revisa em `Colecoes.csv`.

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
