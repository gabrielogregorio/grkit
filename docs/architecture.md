# Arquitetura

O app é uma página numa WebView, com o hardware atendido por Java puro.

| Pasta | Conteúdo |
|---|---|
| `src/` | Java: sensores, GPS, áudio, câmera de códigos, alarmes, viagem em segundo plano, autoclicker e luz noturna |
| `web/core/` | ponte tipada, validação, ajustes salvos, matemática, desenho e componentes de tela |
| `web/tools/` | uma ferramenta por arquivo |
| `web/app.ts` | grade inicial e navegação |
| `assets/` | HTML e CSS; `assets/js/app.js` é gerado de `web/` |
| `scripts/` | empacotar, testar no aparelho e tirar imagens das telas |

## Ponte

`Bridge.java` expõe os métodos descritos na interface `Bridge` de `web/core/types.ts`. Respostas com estrutura chegam em JSON e passam por um schema de `web/core/answers.ts`, por meio de `phone`. Eventos do Android chegam por `onNative`.

Leituras de sensor ficam num buffer em Java e a página busca todas uma vez por quadro. Som do microfone segue a mesma ideia, em blocos numerados (`web/core/microphone.ts`).

Fora do Android, `web/core/simulator.ts` implementa a mesma interface com leituras inventadas. É o que `pnpm shots` usa.

## Ferramenta

Cada arquivo exporta um `Tool` com `id`, `title`, `icon` e `mount(root, life)`. Tudo que a tela liga passa pelo `life`, que desliga na saída: `life.sensor`, `life.every`, `life.frame`, `life.native` e `life.onClose`. Para incluir uma ferramenta, crie o arquivo e ponha o objeto em `GROUPS`, em `web/app.ts`.

## Ajustes salvos

`SETTINGS`, em `web/core/settings.ts`, tem um schema por chave, com o padrão dentro dele. Valor ausente, velho ou quebrado vira o padrão, campo a campo. Listas descartam só o registro ruim. Chave que guarda dado ou calibração da pessoa também entra em `web/core/reset.ts`.

## Rede

A página não tem acesso à internet. Só `TileServer.java` baixa quadros do mapa, com cache, e `findPlaces` usa o serviço de endereços do aparelho.
