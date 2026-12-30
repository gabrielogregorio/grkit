# 0003: validar na fronteira com Zod

**Contexto:** o tipo não garante o que chega do Android nem o que uma versão antiga deixou salvo.

**Decisão:** tudo que entra passa por um schema Zod. Resposta do Android fora do formato é erro. Ajuste salvo fora do formato vira o padrão.

**Por quê:** o tipo sai do schema, então os dois não divergem. Ajuste quebrado não impede a tela de abrir.

**Descartado:** conferência manual, repetida em cada tela. Conversão com `as`, que só esconde o problema.

**Consequências:** o Zod soma cerca de 100 KB à página. Ele roda sem compilar os schemas (`jitless`), porque a política da página proíbe `eval`. Importe com `import * as z`: a outra forma leva junto as traduções, mais 260 KB. Leituras de sensor não passam pelo Zod: são números em alta frequência.
