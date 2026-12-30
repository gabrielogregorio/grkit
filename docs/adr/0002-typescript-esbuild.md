# 0002: TypeScript em tudo, empacotado com esbuild

**Contexto:** a WebView só executa JavaScript, e erro de nome ou de campo ausente só aparecia no aparelho.

**Decisão:** app, testes, scripts e configurações em TypeScript estrito. O esbuild gera `assets/js/app.js`, que não vai para o git. Testes e scripts rodam direto no Node 24, que ignora os tipos.

**Por quê:** um único idioma, sem etapa de compilação nos testes, e empacotar leva milissegundos.

**Descartado:** `tsc` gerando um arquivo por módulo, que não inclui dependências. Vite, porque não há servidor de desenvolvimento.

**Consequências:** só sintaxe que pode ser apagada (`erasableSyntaxOnly`): sem `enum` nem propriedade declarada no construtor. O esbuild não confere tipos; quem confere é `pnpm typecheck`.
