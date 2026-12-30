# 0005: uma pasta por ferramenta

**Contexto:** são mais de vinte ferramentas, e a lista só cresce.

**Decisão:** cada ferramenta é uma pasta em `src/features/`, com tela, funções, desenho, ajustes e testes. Um catálogo lista todas, e uma rota só abre qualquer uma. O que duas usam vai para `src/shared/`.

**Por quê:** ferramenta nova soma arquivos em vez de mexer nos que existem. Tirar uma é apagar a pasta e uma linha.

**Descartado:** pastas por tipo (`components`, `hooks`, `screens`), que espalham cada ferramenta por toda a árvore. Uma rota por ferramenta, que repetiria o catálogo.

**Consequências:** uma feature não importa outra. Código parecido em duas fica repetido até a segunda precisar mesmo dele.
