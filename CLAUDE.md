# GRKit - instruções para agentes

Leia antes de mexer: [arquitetura](docs/architecture.md), [práticas](docs/practices.md), [testes](docs/testing.md) e [decisões](docs/adr/README.md).

- App só para Android, em Expo e React Native. Nunca renderize uma tela como web, nem para testar: nada de `react-native-web`, navegador ou Playwright. Tela se confere com `jest-expo` e no aparelho.
- Node 24 e `pnpm install`. Depois de mexer: `pnpm check`. Pacote do SDK entra com `pnpm exec expo install <pacote>`.
- Nada de JavaScript no repositório, nem em configuração. `android/` é gerado pelo `expo prebuild` e não vai para o git: mude `app.config.ts` ou um config plugin.
- Ferramenta nova é uma pasta em `src/features/<nome>/` e uma linha em `src/features/catalog.ts`. Uma feature não importa outra; o que duas usam vai para `src/shared/`, que não importa feature nenhuma.
- Função com regra fica em arquivo próprio, sem React, com o teste ao lado (`nome.ts` e `nome.test.ts`).
- Ajuste salvo nasce com `defineSetting`, no `settings.ts` da feature, com schema e padrão. Nunca leia o `kv-store` direto.
- Sensor só por `useSensor`: ele desliga quando a tela fecha e avisa quando o aparelho não tem.
- Desenho recebe um `Pen`, nunca o Skia. É o que deixa testar o que foi desenhado.
- Sinais do nível: aceleração positiva em X = lado direito mais alto; o horizonte gira no sentido de `+deviation`.
