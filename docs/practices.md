# Práticas

`pnpm check` cobra quase tudo abaixo. O mesmo roda antes do commit (lefthook) e no CI.

## Tipos

- TypeScript estrito, sem `any` e sem conversão com `as` (só `as const`). A exceção fica numa linha com o motivo ao lado.
- O tipo de dado externo sai do schema com `z.infer`, nunca escrito à parte.
- Função declarada tem tipo de retorno. Lista fixa de opções vira `as const`, e o tipo sai dela.
- Item de lista pode não existir: trate o `undefined`.
- `web/` só usa o que existe no ES2021, para funcionar na WebView 91, que vem com o Android 12.

## Código

- `if` sempre com chaves, linha em branco antes de `return`, nada de ternário dentro de ternário: vire função com nome.
- Função com muitos parâmetros recebe um objeto. Tupla só para coordenada ou par óbvio.
- Número com significado vira constante com nome e unidade.
- Lógica pura fica em `web/core`, sem tocar na tela, para ser testada no Node.
- Identificadores e comentários de código em inglês; texto que a pessoa lê em português.

## Comentários

Só quando o código não mostra o motivo: limite físico, medida feita no aparelho, defeito do Android. Descreva o código como ele é, não a história da mudança.

## Dependências

Uma biblioteca vai no APK pela página (Zod) e outra pelo Java (ZXing). As demais são de desenvolvimento. O pnpm recusa versão publicada há menos de 3 dias e não roda script de instalação fora da lista em `pnpm-workspace.yaml`.
