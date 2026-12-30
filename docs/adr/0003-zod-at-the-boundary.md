# 0003: validar na fronteira com Zod

**Contexto:** o tipo não garante o que chega do Android nem o que uma versão antiga deixou salvo.

**Decisão:** tudo que entra passa por um schema Zod. Resposta do Android fora do formato é erro. Ajuste salvo fora do formato vira o padrão.

**Por quê:** o tipo sai do schema, então os dois não divergem. Ajuste quebrado não impede a tela de abrir.

**Descartado:** conferência manual, repetida em cada tela. Conversão com `as`, que só esconde o problema.

**Consequências:** todo ajuste nasce com `defineSetting`, que exige um schema com padrão. Leituras de sensor não passam pelo Zod: são números em alta frequência.
