# GRKit

Caixa de ferramentas para Android que usa os sensores do celular. Funciona offline, sem anúncio, sem conta e sem chave de API. 

| Grupo | Ferramentas |
|---|---|
| Medir | bússola, nível e prumo, régua, mapa e posição, luz, detector de metais, som e afinador |
| Movimento | velocímetro com viagens, para-brisa, movimento e vibração, sismógrafo, passos |
| Dia a dia | leitor de códigos, autoclicker, cronômetro, timers, contadores, luz noturna, lanterna, código Morse, conversor |
| Testar o celular | check-up, testes de tela, todos os sensores, aparelho e bateria |

Autoclicker e luz noturna também ligam por widget e pelas configurações rápidas.

<img src="docs/demo-measure.gif" alt="Três telas do GRKit no celular: o decibelímetro com o espectro do som ao vivo, o sismógrafo desenhando um terremoto simulado e o teste de toque ficando verde onde o dedo passa" width="702">

<img src="docs/demo-daily.gif" alt="Três telas do GRKit no celular: o conversor transformando 254 mm em 10 polegadas, o cronômetro marcando voltas e o contador somando a cada toque" width="702">

## Rodar

Precisa de Node 24, pnpm, JDK 21 e do Android SDK (`ANDROID_HOME`).

```sh
pnpm install
pnpm exec lefthook install   # checagem antes de cada commit
pnpm exec expo prebuild --platform android
pnpm exec expo run:android --variant release
```

Com `GRKIT_VARIANT=preview` nos dois últimos comandos, o app sai com outro nome e outro pacote e fica instalado ao lado do oficial.

| Comando | O que faz |
|---|---|
| `pnpm check` | tipos, lint, formatação e testes com cobertura mínima |
| `pnpm test` | testes, sem aparelho |
| `pnpm format` | formata |
| `cd android && ./gradlew :phone:testDebugUnitTest` | testes da parte em Kotlin |

Cada ferramenta é uma pasta em `src/features/`. Documentação técnica em [docs](docs/README.md).

## Limites conhecidos

- A bússola depende do magnetômetro: metal, ímã e capa magnética mudam a direção. O app avisa quando o campo foge do normal.
- Decibéis, régua e capacidade da bateria são estimativas. As duas primeiras têm calibração no app.
- Autoclicker e luz noturna pedem o serviço de acessibilidade, porque só ele pode tocar e desenhar sobre outros apps. O GRKit não lê a tela.
- O nível precisa ser calibrado no aparelho, com duas leituras em meia volta, porque a câmera saliente inclina o celular na mesa.
