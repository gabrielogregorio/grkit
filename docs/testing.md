# Testes

| Camada | Onde | O que confere |
|---|---|---|
| Função | `nome.test.ts`, ao lado do arquivo | conta, texto e limite |
| Desenho | `draw-*.test.ts` | o que foi escrito, girado e pintado, por uma caneta que grava |
| Tela | `*-screen.test.tsx` | o que a pessoa vê e toca, com leituras de sensor de mentira |
| Kotlin | `modules/phone/android/src/test/` | plano do autoclicker, horário da luz noturna, gravação de viagem e leitura de código |
| Navegação | `src/features/home/navigation.test.tsx` | cartão, rota e tema |

`pnpm test` roda tudo no Node, sem aparelho. `pnpm test:coverage` mostra a cobertura e falha abaixo do mínimo: 90% de linhas, comandos e funções, 85% de desvios.

No lugar do módulo nativo entra `test/fake-phone.ts`: o teste diz o que o celular responde e confere o que foi pedido a ele.

`skia-pen.ts` fica fora da conta: é a tradução direta para o Skia, que só existe no aparelho. Nenhum teste renderiza a tela como web.

## O que vale um teste

- Conta que pode errar em silêncio: ângulo, conversão, limite.
- Defeito que já aconteceu, com os números medidos na hora.
- Valor conferido por fonte externa, como tabela publicada, e não pela própria fórmula.

Teste que só repete o código ou confere o próprio dublê não entra só para subir a cobertura.

## CI

| Workflow | Quando | O que faz |
|---|---|---|
| `check-quality.yml` | PR e `main` | tipos, ESLint, Prettier, versões do SDK, vulnerabilidades e regras do repositório |
| `tests.yml` | PR e `main` | testes com cobertura mínima, testes do módulo Kotlin e APK |
| `codeql-analysis.yml` | PR, `main` e toda segunda | análise de segurança de TypeScript e workflows |

## Gerar uma versão

O GitHub não publica versão. Suba `version` no `package.json` e `versionCode` no `app.config.ts`, gere o APK no computador e assine com a chave do app já instalado: o Android só atualiza um app assinado com a mesma chave. Guarde uma cópia dela fora do repositório.
