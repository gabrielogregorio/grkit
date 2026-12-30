# GRKit - instruções para agentes

Leia antes de mexer: [arquitetura](docs/architecture.md), [práticas](docs/practices.md), [testes](docs/testing.md) e [decisões](docs/adr/README.md).

- Node 24 e `pnpm install`. Build só com `./build.sh` (sem Gradle). Depois de mexer: `pnpm check` e `./build.sh test`. Com o celular ligado e o GRKit na tela: `./build.sh e2e`. O emulador roda no GitHub Actions, não no PC.
- Nada de JavaScript no repositório, nem em script ou configuração. `assets/js/` é gerado e ignorado pelo git.
- Função nova leva teste unitário e, se der, de ponta a ponta em `scripts/e2e.ts`.
- `src/`: Java puro com sensores, GPS, áudio, alarme e serviço de viagem. `web/core`: ponte, matemática pura, desenho. `web/tools`: uma ferramenta por arquivo, com `mount(root, life)`.
- Dado que vem do Android passa por um schema de `core/answers.ts`; dado salvo, por `core/settings.ts`. Nunca use `JSON.parse` direto numa ferramenta.
- Tudo que uma tela liga passa pelo `Life` (sensor, timer, quadro), que desliga ao sair. `setInterval` solto é erro de lint.
- Os eventos de sensor ficam num buffer em Java e a página busca uma vez por quadro. Não empurre evento por `evaluateJavascript`.
- O Android esconde da lista sensores com permissão não concedida, e o `SensorManager` guarda a lista em cache: por isso existe `sensorReload`.
- Rede: só `TileServer.java` baixa algo (quadros do OpenStreetMap, um a um, com cache e User-Agent próprio, como a política deles exige; nada de baixar região inteira). A página continua sem acesso à rede: o resto cai em 404 no `AssetServer`.
- Chave nova em `SETTINGS` que guarda dado ou calibração do usuário precisa entrar em `core/reset.ts` (`RECORDS` ou `CALIBRATIONS`), senão "Só os ajustes" apaga.
- `rough` (Wi-Fi e antenas) serve só para lugar no mapa e bússola, nunca para velocidade ou viagem.
- Distância de viagem integra a velocidade Doppler. Somar saltos de posição conta ruído de GPS como movimento.
- Sinais do nível: aceleração positiva em X = lado direito mais alto; o horizonte gira no sentido de `+deviation`.
- Texto de código lido é entrada não confiável: nunca abra sozinho, e só os esquemas de `LINK_SCHEMES` saem para outro app.
- O autoclicker começa desligado, não lê a tela (`canRetrieveWindowContent=false`) e o volume para baixo sempre para. Não tire isso.
