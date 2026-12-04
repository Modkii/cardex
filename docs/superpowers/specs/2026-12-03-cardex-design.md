# Cardex — Documento de design

**Status:** aprovado para a Fase 1 · **Data:** 2026-12-03
**Escopo:** visão geral do projeto + detalhamento da **Fase 1 (app)**. As fases 2 a 4 ganham um plano próprio quando chegar a vez delas.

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

**Antiobjetivos (o projeto falha se acontecer, mesmo funcionando)**
- Exigir gasto recorrente ou conta Apple paga.
- Virar um projeto longo. Se uma fase crescer demais, cortar escopo antes de continuar.
- Visual genérico de "app de cartas colorido": a cor aparece **só** na raridade.

## 3. Restrições

- **Expo (React Native + TypeScript)**, testado pelo **Expo Go** no iPhone, sem Mac e sem conta Apple. **[decidido]**
- Usar **somente bibliotecas incluídas no Expo Go**, sempre instaladas com `npx expo install`. Se alguma faltar, parar e avisar o Gabriel antes de trocar de caminho, porque sair do Expo Go pode exigir um Mac.
- **Supabase no plano Free** (a partir da Fase 2): 500 MB de banco, 1 GB de arquivos, pausa após 1 semana sem atividade. **[decidido]**
- **IA (Fase 4):** Claude Haiku 5.5, pago com os US$ 100 mensais de crédito de API do plano Max. Custo efetivo zero. **[decidido]**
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
| **3. Catálogo** | Feito em conjunto: JSON dos carros esportivos (≈10–15 marcas, modelos, gerações, raridade, ficha, coleções). A IA faz o rascunho e o Gabriel revisa. | `catalog.json` real |
| **4. Identificação por IA** | Edge Function do Supabase que manda a foto para o Claude Haiku 5.5 e devolve as 3 opções mais prováveis; "nenhum desses" leva ao registro manual. | Scan automático |
| **Depois** | Conquistas, XP, desafios semanais, compartilhar card como imagem, comparar dois carros, mapa (só para fotos tiradas pelo app), animação de revelação, **tema claro** (fundo branco, tinta cinza). **[decidido]** | Versão completa |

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
5. **Capturar.** Botão central com duas opções: **Câmera** e **Galeria**. Depois vai para **Registrar**: busca no catálogo (marca, modelo ou geração, sem diferenciar acentos nem maiúsculas) e confirmação. A opção **"Não está na lista"** registra como **fora do catálogo**, digitando o nome: fica salvo, mas não conta no progresso. Na Fase 4, as 3 opções da IA aparecem no topo dessa mesma tela.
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

**Catálogo (`src/catalog/catalog.json`):**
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

**Progresso [proposta]:** cada **geração** conta como 1 entrada. "Porsche 12/48" = 12 gerações de Porsche capturadas, de 48 no catálogo. Capturar de novo a mesma geração só soma no "visto Nx". Capturas fora do catálogo e capturas de gerações que não existem mais no catálogo não contam.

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

## 7. Fase 2: Supabase (resumo; plano próprio depois)
- Supabase Auth com e-mail e senha. **[proposta]** Desativar a confirmação de e-mail no painel, já que o app é para uso próprio.
- Tabela `sightings` com as colunas da seção 6.5 (`photo_path` no lugar de `photoUri`) e RLS para que cada usuário só leia e escreva as próprias linhas.
- Bucket privado `sightings`, com o caminho `<user_id>/<id>.jpg` e RLS por usuário.
- `SupabaseAuthService` e `SupabaseSightingsRepository` implementam as mesmas interfaces da Fase 1. Os dados locais de teste **não** são migrados **[proposta]**.

## 8. Fase 3: Catálogo (resumo)
Montado em conjunto com o Gabriel. A IA gera o rascunho por marca, no formato da seção 6.5. O Gabriel revisa a raridade e os dados. Começa com ≈10–15 marcas esportivas. Os IDs seguem o padrão `marca-modelo-geracao`.

## 9. Fase 4: Identificação por IA (resumo)
- **Claude Haiku 5.5** via API da Anthropic, pago com os créditos do plano Max. **Manter a recarga automática desativada.**
- Antes de começar: resgatar os créditos em claude.ai → Configurações → Cobrança → API credits (vinculando uma organização do Claude Console) e criar a chave de API.
- O app manda a foto (já reduzida para 1600 px) para uma **Edge Function do Supabase**, que guarda a chave como secret e devolve até 3 `{ generationId, confidence }`.
- O prompt recebe a lista de gerações do catálogo e responde **só** com IDs dessa lista, em JSON. Se nenhuma opção for confiável, responde "nenhum" e o app vai para o registro manual.
- Reserva: Gemini na faixa gratuita.
