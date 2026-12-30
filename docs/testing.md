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

`check-quality.yml` confere tipos, lint, formatação e scripts. `tests.yml` roda os testes unitários, gera o APK e o testa em emuladores com Android 12 e 14.
