# Arquitetura

App Android em Expo e React Native, todo em TypeScript. Kotlin só entra onde o Android exige código nativo, num módulo Expo próprio.

| Pasta | Conteúdo |
|---|---|
| `src/app/` | rotas: a inicial e `[tool].tsx`, que abre qualquer ferramenta do catálogo |
| `src/features/<nome>/` | uma ferramenta inteira: tela, funções, desenho, ajustes e testes |
| `src/features/catalog.ts` | a lista das ferramentas |
| `src/shared/` | o que mais de uma feature usa: tema, componentes, matemática, sensores, ajustes e desenho |
| `modules/phone/` | módulo Expo em Kotlin: o que o Android só oferece em código nativo |
| `test/` | sensores, armazenamento e caneta de mentira para os testes |

As dependências vão num sentido só: `app` usa `features`, `features` usa `shared`. O lint impede `shared` de importar uma feature.

## Uma feature

| Arquivo | Papel |
|---|---|
| `index.ts` | nome, ícone, grupo e tela, para o catálogo |
| `<nome>-screen.tsx` | a tela |
| `use-<nome>.ts` | liga os sensores à tela |
| `draw-<coisa>.ts` | desenha com um `Pen` |
| `settings.ts` | ajustes salvos |
| um arquivo por função | conta ou texto, sem React, com o teste ao lado |

Para incluir uma ferramenta: crie a pasta e ponha a feature em `catalog.ts`. Rota, cartão e título saem daí.

## Desenho

`Drawing` mede o espaço e chama a função de desenho a cada leitura. Ela recebe um `Pen` (linha, círculo, caixa, polígono, texto); `skia-pen.ts` é a única parte que conhece o Skia.

## Módulo `phone`

| Parte | Por que é nativa |
|---|---|
| Sensores | o Expo não expõe todos, nem a taxa máxima, nem a precisão |
| GPS e viagens | satélites, e gravação que segue com a tela apagada, num serviço |
| Autoclicker e luz noturna | serviço de acessibilidade, janelas flutuantes, widgets e botões rápidos |
| Câmera | lê códigos e mede a luz de cada quadro sem copiar a imagem para o JavaScript |
| Som | microfone sem tratamento e tom por canal |
| Timers | alarme exato, que toca com o app fechado |

Resposta com estrutura vai como JSON e passa por um schema em `src/shared/phone/answers.ts`. Os sensores enchem uma fila, que o JavaScript esvazia a cada 16 ms: um evento por leitura não daria conta de centenas por segundo.

## Leituras rápidas

O sensor alimenta um objeto comum (`*-log.ts`), e `useSampled` tira uma foto dele algumas vezes por segundo. A tela redesenha no ritmo dela, não no do sensor.

## Ajustes salvos

`defineSetting` guarda um valor no aparelho, com schema Zod e padrão. Valor ausente, velho ou quebrado vira o padrão. `useSetting` redesenha a tela quando ele muda. O tipo do ajuste (`option`, `calibration`, `record`) separa o que "Restaurar padrão" apaga.
