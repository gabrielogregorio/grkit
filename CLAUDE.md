# GRKit - instruções para agentes

- Retomando? Leia `COMO-RETOMAR.md` primeiro: tem o estado e o que falta testar no celular. Atualize lá quando algo mudar.
- Build só com `./build.sh` (sem Gradle). Rode `./build.sh test` depois de mexer e `./build.sh e2e` com o celular ligado e o GRKit na tela. O emulador roda no GitHub Actions, não no PC. Função nova leva teste unitário e, se der, de ponta a ponta em `scripts/e2e.mjs`.
- `src/`: Java puro com sensores, GPS, áudio, alarme e serviço de viagem. `assets/js/core`: ponte, matemática pura, desenho. `assets/js/tools`: uma ferramenta por arquivo, com `mount(root, life)`.
- Tudo que uma tela liga passa pelo `Life` (sensor, timer, quadro), que desliga ao sair. Não use `setInterval` solto.
- Os eventos de sensor ficam num buffer em Java e a página busca uma vez por quadro. Não empurre evento por `evaluateJavascript`.
- O Android esconde da lista sensores com permissão não concedida, e o `SensorManager` guarda a lista em cache: por isso existe `sensorReload`.
- Rede: só `TileServer.java` baixa algo (quadros do OpenStreetMap, um a um, com cache e User-Agent próprio, como a política deles exige; nada de baixar região inteira). A página continua sem acesso à rede: o resto cai em 404 no `AssetServer`.
- Chave nova em `preferences` que guarda dado ou calibração do usuário precisa entrar em `core/reset.js` (`RECORDS` ou `CALIBRATIONS`), senão "Só os ajustes" apaga.
- `rough` (Wi-Fi e antenas) serve só para lugar no mapa e bússola, nunca para velocidade ou viagem.
- Distância de viagem integra a velocidade Doppler. Somar saltos de posição conta ruído de GPS como movimento.
- Sinais do nível: aceleração positiva em X = lado direito mais alto; o horizonte gira no sentido de `+deviation`.
- Texto de código lido é entrada não confiável: nunca abra sozinho, e só os esquemas de `LINK_SCHEMES` saem para outro app.
- O autoclicker começa desligado, não lê a tela (`canRetrieveWindowContent=false`) e o volume para baixo sempre para. Não tire isso.
