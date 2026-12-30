# GRKit

Caixa de ferramentas para Android que usa os sensores do celular. Funciona offline, sem anúncio, sem conta e sem chave de API. 

> A versão 2, em React Native, está sendo escrita nesta branch. Já tem bússola, nível e prumo, cronômetro, contadores e conversor. As outras ferramentas da versão 1 ainda vão chegar.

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

Cada ferramenta é uma pasta em `src/features/`. Documentação técnica em [docs](docs/README.md).

## Limites conhecidos

- A bússola depende do magnetômetro: metal, ímã e capa magnética mudam a direção. O app avisa quando o campo foge do normal.
- O nível precisa ser calibrado no aparelho, com duas leituras em meia volta, porque a câmera saliente inclina o celular na mesa.
