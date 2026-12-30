# Arquitetura

App Android em Expo e React Native, todo em TypeScript. Kotlin só entra onde o Android exige código nativo, num módulo Expo próprio.

| Pasta | Conteúdo |
|---|---|
| `src/app/` | rotas: a inicial e `[tool].tsx`, que abre qualquer ferramenta do catálogo |
| `src/features/<nome>/` | uma ferramenta inteira: tela, funções, desenho, ajustes e testes |
| `src/features/catalog.ts` | a lista das ferramentas |
| `src/shared/` | o que mais de uma feature usa: tema, componentes, matemática, sensores, ajustes e desenho |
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

## Ajustes salvos

`defineSetting` guarda um valor no aparelho, com schema Zod e padrão. Valor ausente, velho ou quebrado vira o padrão. `useSetting` redesenha a tela quando ele muda.
