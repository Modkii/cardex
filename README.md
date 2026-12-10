# Cardex

<p align="center"><img src="logo/logo-1600x1000.png" alt="Logo do Cardex: a frente de um Koenigsegg desenhada em pontos" width="640"></p>

**Uma Pokédex de carros para car spotting.** Você vê um carro na rua, tira uma foto, escolhe o modelo no catálogo e ele entra na sua Cardex como um card, com uma raridade. O app acompanha o progresso por marca e por coleção, dá XP por carro novo e mostra tudo num visual preto e branco em que a cor só aparece na raridade.

É um projeto pessoal e de portfólio, feito em React Native com Expo, e roda no iPhone pelo Expo Go. Não está nas lojas.

**🎬 Veja o app funcionando:** [vídeo de 1min33 no YouTube](https://youtu.be/FAzoMFHwIB4)

[![Vídeo do Cardex no YouTube](https://img.youtube.com/vi/FAzoMFHwIB4/maxresdefault.jpg)](https://youtu.be/FAzoMFHwIB4)

---

## O que o app faz

- **Capturar.** O botão CAPTURAR, na tela inicial, abre a câmera ou a galeria. Depois vem o registro: você busca o carro no catálogo pelo nome da marca, do modelo ou da versão, sem se preocupar com acentos ou maiúsculas, e confirma. Um carro que não está no catálogo pode ser salvo como "fora do catálogo": fica guardado, mas não conta no progresso.
- **Cards.** Cada versão do catálogo é um card, com a foto que você tirou, os anos, a raridade, a ficha técnica (potência, 0–100 km/h, velocidade máxima, unidades fabricadas), uma curiosidade, quantas vezes você já viu o carro e a lista das suas capturas. Tocar na foto abre a foto em tela cheia, onde também dá para apagá-la.
- **Raridades.** São seis, cada uma com uma cor. Em volta da foto do card fica uma tinta marmorizada (suminagashi) feita de pontos nessa cor, que balança devagar como tinta na água. Quanto mais rara a versão, mais tinta.

  | Raridade | Cor |
  |---|---|
  | Comum | cinza `#8C8C8C` |
  | Raro | azul `#3D7BFF` |
  | Épico | roxo `#9B5CFF` |
  | Lendário | dourado `#E8B23A` |
  | Exótico | vermelho `#D7263D` |
  | Mítico | as quatro cores juntas |

- **Coleção.** Uma aba com as marcas, as coleções temáticas ("Carros dos anos 90", "Ícones dos pôsteres", hipercarros e outras) e a busca. As versões que você ainda não capturou aparecem como silhueta, sem cor e sem tinta.
- **Tela inicial.** Um mostruário em que um carro desenhado com 5.000 pontos se desfaz e vira o próximo, ponto a ponto, sobre ondas de pontos no chão e um céu de pontos que reagem a cada troca. Os carros se revezam sozinhos, e um toque passa para o próximo. Logo abaixo ficam a showroom (espaços para expor os seus cards favoritos) e o total de versões capturadas.
- **Nível e XP.** Cada versão nova dá XP pela raridade (de 10 na Comum a 320 na Mítica), e o XP dá o nível. No perfil, a foto fica dentro de uma borda de tinta que sobe com o nível, da Comum até a Mítica. As bordas mais altas também pedem carros da raridade delas: a Lendária, por exemplo, só libera com o nível 31 e três Lendárias diferentes.
- **Perfil.** Foto de perfil, nível, total de versões capturadas, a captura mais rara, a lista do que está fora do catálogo e a escolha entre o tema escuro e o claro.
- **Conta na nuvem.** Login com e-mail e senha, e as capturas e fotos ficam no Supabase. Sem configuração do Supabase, o app funciona do mesmo jeito, guardando tudo só no aparelho.

## O catálogo

O catálogo tem **1.643 versões de 61 marcas, em 17 coleções**: esportivos, hipercarros e carros de corrida, mas também os clássicos populares que todo mundo reconhece (Fusca, Opala, Kombi, Uno) e os carros comuns com versão esportiva famosa (Civic Type R, Golf GTI).

A regra é ter poucas variações: um card por carro, ou por geração que se reconhece de longe. Uma versão só ganha card próprio quando é muito diferente, como o carro de corrida ao lado do de rua, uma carroceria própria ou a versão esportiva com nome próprio.

A raridade parte da produção e da idade: carros com 20 mil unidades ou mais são Comuns, e os feitos em poucas unidades ou só para corrida chegam a Exótico e Mítico. Os dados foram montados à mão e podem ter erros; corrigir é simples (veja abaixo).

## Como funciona por dentro

- **Expo SDK 58**, React Native 0.88 e React 19, em **TypeScript strict**, com navegação pelo **expo-router**.
- **Só bibliotecas que já vêm no Expo Go.** O app roda no iPhone sem Mac, sem Xcode e sem conta de desenvolvedor da Apple.
- **Desenho com Skia** (`@shopify/react-native-skia`) e animação com **Reanimated**. A tinta, os pontos dos carros e o chão do mostruário são shaders e atlas de sprites, desenhados na GPU.
- **A tinta vem de "chapas" prontas.** Uma simulação de tinta marmorizada em partículas roda no computador (`npm run ink:build`) e grava cada composição como um arquivo de pontos. O app só desenha esses pontos uma vez numa imagem e aplica o balanço da água num shader, o que mantém o celular leve.
- **Os carros do mostruário também são gerados antes.** `npm run scene:build` lê uma foto recortada de cada carro e distribui 5.000 pontos pela imagem, mais densos nas bordas, nos vincos e nas rodas, e grava os pontos e a silhueta em JSON.
- **Dados por trás de interfaces.** As telas só falam com os dados por `AuthService` e `SightingsRepository`, entregues por um `ServicesProvider`. Há duas implementações de cada: uma local (AsyncStorage e arquivos no aparelho) e uma no Supabase (Auth, Postgres com Row Level Security e Storage para as fotos). Trocar uma pela outra não muda nenhuma tela.
- **Regras de negócio puras e testadas.** Catálogo, busca, coleções, progresso, nível, XP e as contas da tinta e da cena são funções puras, escritas com testes antes do código. São cerca de 950 testes em Jest, incluindo testes que desenham os shaders de verdade e conferem os pixels.

## Estrutura

```
src/
  app/          telas (expo-router): abas Cardex, Coleção e Perfil, card, marca, coleção, câmera, registro, login
  catalog/      catálogo: leitura, validação, busca e os dados em JSON
  progress/     progresso por marca e coleção, nível e XP
  data/         AuthService, SightingsRepository e as implementações local e Supabase
  ink/          a tinta suminagashi: chapas, shaders e componentes
  scene/        o mostruário de pontos: dados dos carros, troca, faíscas, chão e céu
  showroom/     a showroom da tela inicial
  components/   componentes de interface (vidro, cards, grade, painéis)
  theme/        temas escuro e claro
catalogo/       o catálogo em CSV, um arquivo por marca (abre no Excel)
scripts/        importador do catálogo, gerador das chapas de tinta, gerador dos pontos dos carros, logos
supabase/       migrations do banco (tabelas e políticas de acesso)
assets/         fontes, ícones e os logotipos das marcas em cinza
docs/           documento de design, histórico das decisões e os planos de cada fase
```

O documento de design (`docs/superpowers/specs/2026-12-03-cardex-design.md`) é a fonte da verdade: explica o que cada parte faz e por quê, e registra cada decisão tomada.

## Rodar o projeto

Precisa do Node.js e, no iPhone, do app **Expo Go**.

```bash
npm install
npx expo start
```

Aponte a câmera do iPhone para o QR code que aparece no terminal (o celular e o computador precisam estar na mesma rede Wi-Fi).

### Com a nuvem (opcional)

Sem configuração, o app guarda tudo no aparelho. Para usar login e capturas na nuvem:

1. Crie um projeto no [Supabase](https://supabase.com) (o plano gratuito basta).
2. Rode as migrations de `supabase/migrations/`, em ordem, no SQL Editor do painel.
3. Copie `.env.example` para `.env` e preencha a URL do projeto e a chave *publishable*. A chave secreta nunca entra no app: o próprio app recusa uma chave secreta.

## Comandos

| Comando | O que faz |
|---|---|
| `npx expo start` | Abre o servidor de desenvolvimento. |
| `npm test` | Roda os testes. |
| `npm run typecheck` | Confere os tipos do TypeScript. |
| `npm run test:cloud` | Testa as regras do Supabase num projeto de verdade (precisa do `.env`). |
| `npm run catalog:import` | Lê os CSV de `catalogo/` e atualiza o catálogo do app. |
| `npm run catalog:import:remove` | O mesmo, permitindo tirar versões do catálogo de propósito. |
| `npm run scene:build` | Gera os pontos dos carros do mostruário a partir das fotos em `cena/fontes/`. |
| `npm run ink:build` | Gera as chapas de tinta (leva alguns minutos). |
| `npm run logos:build` | Gera os logotipos das marcas em cinza. |

## Editar o catálogo

O catálogo é editado em planilhas: cada marca é um arquivo `.csv` em `catalogo/`, com uma linha por versão (modelo, versão, anos, raridade, ficha técnica, curiosidade). Depois de editar, rode `npm run catalog:import`.

O importador confere tudo antes de gravar e, se encontrar um problema, para sem mudar nada e diz o arquivo e a linha. Ele também protege as capturas: cada versão tem um ID, e uma versão juntada em outra guarda o ID antigo, para as fotos já registradas continuarem contando. O guia completo das colunas está em [`catalogo/LEIA-ME.md`](catalogo/LEIA-ME.md).

## Adicionar um carro ao mostruário

1. Ponha uma foto do carro, recortado, em fundo transparente ou liso, em `cena/fontes/<id>.png`. Essa pasta fica fora do git.
2. Acrescente o carro (id, nome e classe) à lista `SCENE_CYCLE`, em `src/scene/vehicles.ts`.
3. Rode `npm run scene:build`.

O id não pode começar por número, porque vira nome de variável no arquivo gerado.

## Créditos

- Fonte: [JetBrains Mono](https://www.jetbrains.com/lp/mono/).
- A tinta suminagashi segue o motor de partículas do portfólio do autor.
- Os nomes e logotipos das marcas pertencem aos seus donos e aparecem aqui só para identificar os carros, num projeto pessoal e sem fins comerciais.

## Licença

Todos os direitos reservados. O código está público para consulta, mas não pode ser copiado, modificado ou reutilizado sem autorização do autor. Veja [`LICENSE`](LICENSE).
