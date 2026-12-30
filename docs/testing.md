# Testes

| Camada | Onde | Comando | Precisa de |
|---|---|---|---|
| Lógica em TypeScript | `tests/*.test.ts` | `pnpm test` | Node |
| Lógica em Java | `tests/*.java` | `./build.sh test` | JDK |
| Telas com sensores simulados | `scripts/shots.ts` | `pnpm shots` | Google Chrome |
| Ponta a ponta | `scripts/e2e.ts` | `./build.sh e2e` | celular desbloqueado, GRKit na tela |
| Ponta a ponta no emulador | `scripts/e2e-emulator.sh` | GitHub Actions | nada local |

O teste de ponta a ponta fala com a página pelo depurador da WebView. Ele guarda ajustes e histórico antes, devolve no fim e, se o cabo cair no meio, devolve na próxima execução. Morse por luz, som e vibração só roda em celular de verdade.

## O que vale um teste

- Conta que pode errar em silêncio: ângulo, dígito verificador, decodificação, agenda.
- Defeito que já aconteceu, com os números medidos na hora.
- Valor conferido por fonte externa, como tabela publicada, e não pela própria fórmula.

Teste que só repete o código ou confere o próprio dublê não entra.

## CI

| Workflow | Quando | O que faz |
|---|---|---|
| `check-quality.yml` | PR e `main` | tipos, ESLint, Prettier, vulnerabilidades, ShellCheck e regras do repositório |
| `tests.yml` | PR e `main` | testes unitários, APK e ponta a ponta em emuladores com Android 12 e 14 |
| `codeql-analysis.yml` | PR, `main` e toda segunda | análise de segurança de Java, TypeScript e workflows |
| `create-tag-and-release.yml` | PR aceito na `main` | cria a tag e publica o APK da versão de `version.env`, se ela ainda não saiu |

## Publicar uma versão

1. Suba `VERSION_NAME` e `VERSION_CODE` em `version.env`.
2. Abra o PR para a `main` e aceite com o CI verde.

O Android só atualiza um app assinado com a mesma chave. Guarde a chave nos secrets `GRKIT_KEYSTORE_BASE64` e `GRKIT_KEYSTORE_PASSWORD`; sem eles, cada versão sai com uma chave descartável.
