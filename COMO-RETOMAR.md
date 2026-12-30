# Como retomar o GRKit

Estado em 2026-12-30. Leia isto, depois `README.md` (o que tem, build, limites) e `CLAUDE.md` (regras do código). Nada fica rodando no PC: é só um app Android.

## Estado

- **No celular (Galaxy S20 FE, Android 13):** versão 1.10.0 (versionCode 15), instalada em 2026-12-30. Traz nível de bolha, leitor de códigos, autoclicker, luz noturna, status do GPS e mapa.
- **No disco:** `build/grkit.apk` é a mesma 1.10.0. O código não tem git nem cópia fora desta pasta até o primeiro commit.
- **Testado no PC:** `./build.sh test` (viagem, 13 formatos de código retos e girados, tempo do autoclicker, matemática, Pix e boleto) e `shots.mjs` sem erro.
- **Testado no celular:** bússola, níveis, para-brisa (só a tela de preparo) e autoclicker (só a tela de ajustes) conferidos por `screencap`; decodificador rodando no aparelho com uma imagem gerada no PC.
- **Não rodado no PC:** os prints da 1.4.0 e 1.5.0 (`shots.mjs`) foram interrompidos pela queda da sessão gráfica por falta de memória; as telas da luz noturna foram conferidas no celular. Rode com o PC folgado.
- **Resolvido:** a suspeita dos canvas vazios era só a captura do DevTools. Na tela real aparecem.

## O que falta, em ordem

1. **Luz noturna no aparelho:** a Acessibilidade já está ligada (2026-12-30). Conferir cor, toque passando pelo filtro, barras cobertas, tela deitada, agenda, widget e botão rápido.
2. **Autoclicker no aparelho:** conferidos em 2026-12-30 a barra, os ajustes flutuantes, o modo Um ponto tocando no ritmo certo e o botão Parar. Falta: tocar nos outros 4 modos, arrastar pontos e painel com o dedo, tela deitada, widget, botão rápido e parar com a tecla física de volume para baixo (`adb input keyevent` não passa pelo filtro de teclas, então não serve de teste).
3. **Leitor com câmera:** permissão aceita; Principal, Traseira 2 e Frontal abrem e alternam (2026-12-30). Falta ler códigos reais de papel e embalagem, conferir luz e imagem da galeria. O zoom não aparece: o WebView do S20 FE não oferece zoom em nenhuma câmera.
4. **Morse por som, tela e vibração (1.10.0):** envia por flash, tela, som e vibração e recebe por câmera, som e vibração. Com música perto, use "Só o tom do GRKit (650 Hz)": em "Qualquer tom" uma whistle mais alta que o bipe toma o lugar dele.
   **Morse por luz:** em 2026-12-30 o celular leu o próprio flash refletido na mesa (OI a 150 ms e SOS BRASIL 7 a 250 ms, sem erro). Falta: outra pessoa enviando de longe, à luz do dia, na mão, com a câmera frontal recebendo. O flash com a câmera de trás aberta só responde pela trilha da câmera (`applyConstraints`), não por `setTorchMode`.
5. **Para-brisa rodando:** tela preta, deitada e espelhada; brilho mudando com a luz; Girar, Espelhar e Sair; brilho normal ao sair. Depois o reflexo no carro parado (só o Codex). O brilho da noite (25%) nunca foi medido: `NIGHT_LEVEL` em `assets/js/core/gps.js`.
6. **GPS:** posição e status ao vivo conferidos em 2026-12-30 (11 satélites, ± 11 m; antes a localização do celular estava desligada). Falta, a céu aberto: velocidade, viagem gravando com a tela apagada, aviso de limite, exportação GPX e CSV em Downloads/GRKit.
7. **O resto que nunca rodou no aparelho:** passos, decibelímetro e afinador, digital, timer tocando com a tela apagada, contagem pelo botão de volume, régua calibrada com cartão, calibração do nível.

Quem aceita permissão e liga a acessibilidade é o Codex, na tela. Não ligue por adb.

## Conferir no celular

Antes: `adb devices` e o foco da tela. Se houver outro app em uso (vídeo, ProCam de outro Claude), não abra nada. Não use toque por `adb input` sem conferir o foco.

```bash
cd /home/greg/projetos/grkit
adb shell dumpsys window | grep mCurrentFocus
./build.sh install                          # gera, instala só no usuário principal e ABRE o app
P=$(adb shell pidof com.grkit.app | tr -d '\r')
adb forward tcp:9333 localabstract:webview_devtools_remote_$P
S=/home/greg/projetos/codex/temp/grkit/aparelho
node scripts/phone-tour.mjs $S compass level ruler windshield   # fps, texto e erros; 3,5 s por tela
adb exec-out screencap -p > $S/tela.png     # tela de verdade, use esta para julgar canvas
adb forward --remove tcp:9333
```

O `phone-tour.mjs` volta para a tela inicial no fim. Para o print de uma ferramenta, abra a ferramenta antes de rodar o `screencap`. Não passe `sensors` nem `speed` sem o Codex por perto: elas pedem permissão ao abrir.

## Armadilhas já pagas

- Instale com `--user 0`: o usuário 150 é a Pasta Segura, e `pm list packages` sem `--user 0` dá erro. O `build.sh` já faz isso desde 2026-12-28.
- O campo magnético começa alto (237 µT) e cai para cerca de 46 µT em segundos, provavelmente a calibração do Android assentando. Por isso a bússola pode avisar "campo fora do normal" logo ao abrir.
- O para-brisa trava a rotação (`landscape-locked` em `MainActivity.java`) porque, com o celular deitado, o sensor viraria a imagem.
- O S20 FE não tem barômetro, termômetro ambiente nem sensor de umidade. Os sensores que a Samsung bloqueia podem nem aparecer na lista.

## Onde estão as coisas

| Caminho | O que é |
|---|---|
| `assets/js/tools/windshield.js` | modo para-brisa |
| `assets/js/tools/speed.js`, `assets/js/core/gps.js` | velocímetro; leitura de velocidade e brilho compartilhados |
| `assets/js/tools/level.js`, `assets/js/core/{vials,calibration}.js` | nível e prumo (bolha, horizonte, fio); desenho dos frascos; calibração |
| `assets/js/core/{gps-status,map,place}.js`, `TileServer.java` | status do GPS, mapa OpenStreetMap, escolha de posição |
| `assets/js/tools/scanner.js`, `assets/js/core/codes.js`, `CodeFinder.java` | leitor; interpretação do texto (Pix, boleto, Wi-Fi); ZXing em `libs/` |
| `assets/js/tools/taps.js`, `core/tap-plan.js`, `TapService.java`, `TapPanel.java` (ajustes flutuantes), `TapPlan.java`, `ScreenTool.java`, `Toggle*.java` | autoclicker: ajustes, serviço com barra, tempo; botões rápidos e widgets dos dois |
| `assets/js/tools/night.js`, `NightFilter.java`, `NightPlan.java` | luz noturna: ajustes, camada na tela, cor e agenda |
| `assets/js/tools/seismo.js`, `assets/js/core/{seismo,seismo-paper}.js` | sismógrafo: tela, detecção STA/LTA e intensidade, desenho do papel |
| `assets/js/tools/morse.js`, `assets/js/core/morse.js`, `assets/js/core/cameras.js` | Morse: tela, código e leitura de velocidade desconhecida; escolha de câmera e carregando, usados também pelo leitor |
| `src/com/grkit/app/` | sensores, GPS, viagem, áudio, alarme |
| `scripts/shots.mjs` | prints no PC com sensores simulados |
| `scripts/phone-tour.mjs` | volta pelas telas no celular real |
| `/home/greg/projetos/codex/temp/grkit/` | prints (`prints-v1.1/` no PC, `aparelho/` no celular), fora do git |
