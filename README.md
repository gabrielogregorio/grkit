# GRKit

Caixa de ferramentas para Android que usa os sensores do celular. Funciona offline, sem anúncio, sem conta e sem chave de API. A internet só é usada para baixar as imagens do mapa (OpenStreetMap).

## O que tem

| Grupo | Ferramentas |
|---|---|
| Medir | Bússola (norte magnético e verdadeiro, rumo, sol), nível e prumo (bolha com frasco horizontal, vertical e circular, horizonte e fio de prumo), régua com área e ângulo, mapa com posição ao vivo e escolha de ponto, luz, detector de metais com alerta configurável e ajuste ao ambiente, decibelímetro e afinador |
| Movimento | Velocímetro (viagem em segundo plano, limite com aviso, 0 a 100, satélites, histórico, GPX e CSV), para-brisa (velocidade espelhada para refletir no vidro, fundo preto AMOLED, brilho pelo sensor de luz), acelerômetro com força G e vibração, sismógrafo (papel com agulha ou tambor, detecção de tremor, histórico, imagem e CSV, simulador), passos |
| Dia a dia | Leitor de QR Code e código de barras (17 formatos, câmera ou imagem, Pix, boleto, Wi-Fi, contato, histórico e CSV), autoclicker com 5 modos (barra flutuante, widget e configurações rápidas), luz noturna (filtro de luz azul por cima de tudo, com cor, intensidade, escurecer e agenda por horário ou pelo sol), cronômetro com voltas, vários timers com alarme, contadores, lanterna, Morse por luz ou som (envia e lê pela câmera) com SOS, conversor |
| Testar o celular | Check-up com 17 testes e laudo, 9 testes de tela, todos os sensores com gráfico e CSV, aparelho e bateria |

## Configurar num PC novo

1. Instale o Android SDK (build-tools 36.0.0 e platform android-36), um JDK e o Node 22 ou mais novo.
2. Se o SDK não estiver em `~/Android/Sdk`, defina `ANDROID_HOME`. Se o JDK não for o do Android Studio (snap), defina `JAVA_BIN` com a pasta `bin`.
3. Confira com `./build.sh test`.

## Scripts

- `./build.sh`: gera `build/grkit.apk` (assinado com a chave de debug).
- `./build.sh install`: gera, instala e abre no celular conectado.
- `./build.sh test`: testes unitários (JVM e Node), sem celular nem emulador.
- `./build.sh e2e [nome]`: testes de ponta a ponta no celular conectado, com o GRKit na tela. Guarda e devolve seus dados.
- `./scripts/e2e-emulator.sh [nome]`: os mesmos testes num emulador já ligado. É o que o GitHub Actions roda.

## Testes no GitHub Actions

- `tests.yml`: unitários e APK sem emulador; depois ponta a ponta em emuladores com Android 12 e 14. Morse por flash, som e vibração e o decibelímetro só rodam em celular de verdade e aparecem como `skipped`.
- `check-quality.yml`: ShellCheck, sintaxe, arquivo acima de 5 MB e ações fixadas por hash.
- `PLAYWRIGHT=<pasta com playwright> node scripts/shots.mjs <saída>`: abre todas as telas no PC com sensores simulados e salva os prints.
- `scripts/phone-tour.mjs`: abre as telas no celular real pelo cabo. Passo a passo em `COMO-RETOMAR.md`.

## Limites conhecidos

- O mapa precisa de internet na primeira vez que mostra uma região; depois fica em cache. O OpenStreetMap recebe quais quadros do mapa foram vistos, e a busca por nome usa o serviço de endereços do próprio celular (Google, no S20 FE).
- O decibelímetro usa a sensibilidade que o Android exige do microfone: erro típico acima de 5 dB.
- O detector de metais acha ferro e aço, não cobre nem alumínio.
- O 0 a 100 é interpolado de um GPS de 1 leitura por segundo.
- A régua depende da densidade informada pelo aparelho: calibre com um cartão.
- O para-brisa some com sol forte sem película HUD no vidro, e o celular no painel ao sol esquenta e baixa o brilho.
