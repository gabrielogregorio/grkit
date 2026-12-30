# Práticas

`pnpm check` cobra quase tudo abaixo. Tipos, lint, formatação e testes rodam também antes do commit (lefthook) e no CI.

## Tipos

- TypeScript estrito, sem `any` e sem conversão com `as` (só `as const`).
- O tipo de dado externo sai do schema com `z.output`, nunca escrito à parte.
- Lista fixa de opções vira `as const`, e o tipo sai dela.
- Item de lista pode não existir: trate o `undefined`.

## Código

- Uma feature por pasta, uma função com regra por arquivo, com o teste ao lado.
- `if` sempre com chaves, linha em branco antes de `return`, nada de ternário dentro de ternário: vire função com nome.
- Função com muitos parâmetros recebe um objeto. Tupla só para coordenada ou par óbvio.
- Número com significado vira constante com nome e unidade.
- Arquivo em `kebab-case`. Identificadores e comentários em inglês; texto que a pessoa lê, em português.
- Estilo fica no fim do arquivo do componente; cor vem sempre de `useTheme`.
- Botão, imagem e controle têm papel e nome para o leitor de tela.

## Comentários

Só quando o código não mostra o motivo: limite físico, medida feita no aparelho, defeito do Android. Descreva o código como ele é, não a história da mudança.

## Dependências

As versões seguem o SDK do Expo: `pnpm exec expo install --check` confere. O pnpm recusa versão publicada há menos de 3 dias e não roda script de instalação fora da lista em `pnpm-workspace.yaml`.
