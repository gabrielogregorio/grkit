# GRKit

Caixa de ferramentas para Android que usa os sensores do celular. Funciona offline, sem anúncio, sem conta e sem chave de API. A internet só é usada para baixar as imagens do mapa (OpenStreetMap).

<img src="docs/demo-measure.gif" alt="Três celulares lado a lado: a bússola girando, o nível de bolha até ficar nivelado e depois o horizonte, e o sismógrafo desenhando um tremor simulado" width="800">

<img src="docs/demo-daily.gif" alt="Três celulares lado a lado no tema escuro: o leitor mostra os dados de um QR Code de Wi-Fi, o velocímetro grava uma viagem e mostra os satélites, e o Morse envia SOS" width="800">

<sub>Telas reais do app, gravadas no computador com sensores, GPS e câmera simulados.</sub>

## O que tem

| Grupo | Ferramentas |
|---|---|
| Medir | Bússola (norte magnético e verdadeiro, rumo, sol), nível e prumo (bolha com frasco horizontal, vertical e circular, horizonte e fio de prumo), régua com área e ângulo, mapa com posição ao vivo e escolha de ponto, luz, detector de metais com alerta configurável e ajuste ao ambiente, decibelímetro e afinador |
| Movimento | Velocímetro (viagem em segundo plano, limite com aviso, 0 a 100, satélites, histórico, GPX e CSV), para-brisa (velocidade espelhada para refletir no vidro, fundo preto AMOLED, brilho pelo sensor de luz), acelerômetro com força G e vibração, sismógrafo (papel com agulha ou tambor, detecção de tremor, histórico, imagem e CSV, simulador), passos |
| Dia a dia | Leitor de QR Code e código de barras (17 formatos, câmera ou imagem, Pix, boleto, Wi-Fi, contato, histórico e CSV), autoclicker com 5 modos (barra flutuante, widget e configurações rápidas), luz noturna (filtro de luz azul por cima de tudo, com cor, intensidade, escurecer e agenda por horário ou pelo sol), cronômetro com voltas, vários timers com alarme, contadores, lanterna, Morse por luz, tela, som ou vibração (envia e recebe), conversor |
| Testar o celular | Check-up com 17 testes e laudo, 9 testes de tela, todos os sensores com gráfico e CSV, aparelho e bateria |

## Rodar

Precisa de Node 24, pnpm, JDK 17 ou mais novo e do Android SDK (plataforma 36 e build-tools 36.0.0). O `build.sh` procura o SDK em `ANDROID_HOME` e o Java em `JAVA_BIN`.

```sh
pnpm install
pnpm exec lefthook install   # checagem antes de cada commit
./build.sh install           # compila, instala e abre no celular ligado por USB
```

| Comando | O que faz |
|---|---|
| `./build.sh` | gera `build/grkit.apk` |
| `./build.sh release` | gera `build/grkit-release.apk`, sem depuração |
| `./build.sh test` | testes unitários de Java e TypeScript, sem celular |
| `./build.sh e2e [nome]` | testes de ponta a ponta no celular, com o GRKit na tela |
| `pnpm check` | tipos, lint, formatação e testes de TypeScript |
| `pnpm format` | formata |
| `pnpm shots` | abre todas as telas no Chrome com sensores simulados e salva as imagens em `build/shots` |

Documentação técnica em [docs](docs/README.md).

## Limites conhecidos

- O mapa precisa de internet na primeira vez que mostra uma região; depois fica em cache. O OpenStreetMap recebe quais quadros do mapa foram vistos, e a busca por nome usa o serviço de endereços do próprio celular (Google, no S20 FE).
- O decibelímetro usa a sensibilidade que o Android exige do microfone: erro típico acima de 5 dB.
- O detector de metais acha ferro e aço, não cobre nem alumínio.
- O 0 a 100 é interpolado de um GPS de 1 leitura por segundo.
- A régua depende da densidade informada pelo aparelho: calibre com um cartão.
- O para-brisa some com sol forte sem película HUD no vidro, e o celular no painel ao sol esquenta e baixa o brilho.
