# Catálogo do Cardex

Esta pasta é a fonte do catálogo. Cada arquivo `.csv` abre no Excel com dois cliques. Depois de editar, rode `npm run catalog:import` na pasta do projeto para o app receber as mudanças.

## Arquivos

- `Marcas.csv`: a lista de marcas (ID, Nome, País com a sigla de 2 letras, como DE ou IT).
- Um arquivo por marca, com o nome dela (`Porsche.csv`, `Aston Martin.csv`). Cada linha é uma versão, que vira um card no app.
- `Colecoes.csv`: as coleções.

## Colunas do arquivo de uma marca

| Coluna | Obrigatória | O que colocar |
|---|---|---|
| Modelo | sim | O nome do modelo: `911`, `Huracán`. Linhas com o mesmo modelo ficam juntas no app. |
| Versão | sim | O nome do card: `992 GT3 RS`, `EVO`. |
| Anos | sim | `1994–1998`, `2019–hoje` ou só `1970`. Pode usar hífen comum. |
| Raridade | sim | Comum, Raro, Épico, Lendário, Exótico ou Mítico. |
| Etiquetas | não | Separadas por vírgula. `pista` para carro de corrida, `hipercarro` para hipercarro. A década (`anos-90`) entra sozinha. |
| Potência (cv) | não | Número inteiro. |
| 0–100 km/h (s) | não | Segundos, com vírgula: `2,9`. |
| Vel. máx. (km/h) | não | Número. |
| Unidades | não | Quantas foram fabricadas. |
| Curiosidade | não | Uma frase curta, de até 200 caracteres. |
| ID | não | Veja abaixo. |
| IDs antigos | não | Os IDs das versões que você juntou nesta, separados por vírgula. Veja abaixo. |
| Observações | não | Anotações suas ou dúvidas do rascunho. O app ignora. |

Deixe em branco o que você não souber. Colunas a mais e a ordem das colunas não atrapalham.

## A coluna ID

O ID liga as suas capturas ao card. **Não mude o ID de uma versão que já existe**, mesmo que você troque o nome dela: se o ID mudar, as capturas daquela versão deixam de contar.

Numa linha nova, pode deixar o ID em branco. Ele é montado a partir dos nomes (`lamborghini-huracan-evo`). Se depois você quiser renomear essa versão, escreva antes o ID antigo na coluna.

Se uma versão sumir (a linha foi apagada, ou o nome mudou e o ID estava em branco), o comando para, não muda nada e diz qual é: `Porsche: a versão "porsche-911-993" (911 993) sairia do catálogo`.

- Se você só mudou o nome, escreva esse ID na coluna ID da linha e rode de novo.
- Se juntou essa versão com outra, escreva o ID dela na coluna **IDs antigos** da versão que ficou (veja abaixo) e rode de novo.
- Se quer mesmo tirar o carro do catálogo, rode `npm run catalog:import:remove`.

## Juntar versões (coluna IDs antigos)

Para ter menos opções no registro, várias versões podem virar um card só. Apague as linhas que sobraram e escreva os IDs delas na coluna `IDs antigos` da linha que ficou, separados por vírgula:

| Modelo | Versão | ... | ID | IDs antigos |
|---|---|---|---|---|
| 917 | 917 de corrida | ... | porsche-917-917k | porsche-917-917-30, porsche-917-917lh |

As capturas e a showroom que apontavam para os IDs antigos passam a contar no card que ficou. A coluna também serve para levar uma versão para outra marca: a versão nova, na outra marca, guarda o ID que ela tinha.

Um ID antigo não pode ser o ID de uma versão que ainda existe, nem estar em duas linhas.

A busca do app também olha os IDs (o da linha e os antigos): quem digita "gt3 rs" acha o card do 992, que juntou o GT3 RS. Por isso vale deixar nos IDs antigos o nome que o fã usa.

**Regra de poucas variações (pedido de 2026-12-09):** um card por carro, ou por geração que se reconhece de longe. Variação própria só quando é muito necessária: o carro de corrida ao lado do de rua (como no 917), uma carroceria própria (speedster, por exemplo) ou outro carro com o mesmo nome décadas depois. O card juntado fica com a raridade da versão mais comum, e as unidades são somadas.

## Que carros entram

Desde 2026-12-09, não só esportivos: entram os carros que quem curte carro reconhece e gostaria de registrar, em qualquer carroceria. São os esportivos de qualquer preço (MX-3, Celica, Gol GTI), os carros comuns com versão esportiva ou fama entre fãs (Galant, Civic, Opala) e os clássicos populares que todo mundo reconhece (Fusca, Kombi, Chevette, Uno, Corolla), com o nome que tinham no Brasil. Também entram SUVs e picapes de alto desempenho em todas as marcas (Urus, Cayenne, G 63). Ficam de fora a Fórmula 1 e outros monopostos, caminhões, ônibus, carros-conceito que não foram vendidos e carros sem nada de marcante.

Quase sempre, um carro tem um card só, mesmo com muitas gerações (Corolla, Fusca, Civic). Um segundo card é para a versão esportiva famosa com nome próprio (GTI, Type R, SS, VR-4) ou para a de corrida. A BMW M e a Mercedes-AMG representam a BMW e a Mercedes-Benz inteiras.

## Guia de raridade

| Raridade | Unidades fabricadas |
|---|---|
| Comum | 20 mil ou mais |
| Raro | de 5 mil a 20 mil |
| Épico | de 1 mil a 5 mil |
| Lendário | de 100 a 999 |
| Exótico | de 10 a 99 |
| Mítico | menos de 10, carro de corrida ou protótipo |

Carro com mais de 30 anos sobe um nível. Num card que cobre muitos anos, conta o carro mais novo: um card que vai até hoje (Corolla, 1966–hoje) não sobe. O guia é um ponto de partida: a palavra final é sua.

## Coleções

Cada linha de `Colecoes.csv` é uma coleção. Ela junta carros de um destes jeitos:

- **Etiqueta:** todas as versões que têm aquela etiqueta (`anos-90`, `hipercarro`, `pista`).
- **Versões (IDs):** uma lista escolhida à mão, com os IDs separados por vírgula.

Cada década tem a sua coleção, pela etiqueta automática (desde 2026-12-09, de "Carros dos anos 1900" a "Carros dos anos 2020"). Se entrar um carro de uma década que ainda não tem coleção, acrescente a linha dela, como `anos-10;Carros dos anos 10;anos-10;`. Os testes avisam quando falta.

## Marca nova

1. Acrescente uma linha em `Marcas.csv`.
2. Crie o arquivo `<Nome da marca>.csv` copiando o cabeçalho de outra marca.
3. (Opcional) Para o logotipo aparecer no cartão da marca, ponha um PNG com fundo transparente em `logos/fontes/<ID da marca>.png` (o ID de `Marcas.csv`, como `ferrari.png`) e rode `npm run logos:build`. Sem logotipo, o cartão mostra só o nome.

## Salvar e importar

1. No Excel, salve com Ctrl+S. Se ele perguntar se quer manter o formato CSV, responda que sim.
2. Na pasta do projeto, rode:

   ```
   npm run catalog:import
   ```

3. Se houver erro, o comando diz o arquivo e a linha (`Porsche, linha 12: raridade "Rara X" não existe`) e **não muda nada** no app. Corrija e rode de novo.

## Cuidados com os arquivos

- Não mude o nome dos arquivos. O nome do arquivo é o nome da marca em `Marcas.csv`. Com outro nome (`Porsche revisado.csv`) ou com dois arquivos da mesma marca, o comando para e avisa.
- Salve sempre como CSV. Se houver um `.xlsx` na pasta, o comando para e avisa.
- Toda marca de `Marcas.csv` precisa do arquivo dela, e todo arquivo precisa da marca em `Marcas.csv`.

## Cuidados com o Excel

- O Excel transforma `1.5` em data. Num nome de versão, escreva junto com outro texto: `911 2.7 RS`, não só `2.7`.
- Se uma célula virar data ou número sem você querer, apague e digite um apóstrofo antes: `'2.7`.
- Não comece uma célula com `=`, `+` ou `-`: o Excel entende como fórmula.
