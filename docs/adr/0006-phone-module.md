# 0006: um módulo nativo só para o hardware

Completa a [0004](0004-expo-react-native.md), que esperava usar as bibliotecas do Expo para sensores, GPS e câmera.

**Contexto:** ao portar as ferramentas, as bibliotecas do Expo não bastaram: não entregam todos os sensores nem a precisão de cada leitura, não mostram os satélites, não gravam viagem com a tela apagada e não medem a luz quadro a quadro. Autoclicker, luz noturna, widgets e botões rápidos já exigiam Kotlin.

**Decisão:** um módulo Expo do projeto, `modules/phone`, em Kotlin, com tudo o que é hardware. A bússola e o nível continuam no `expo-sensors`, que basta para eles.

**Por quê:** um módulo só tem uma fronteira só para conferir e para imitar nos testes. As contas ficam em TypeScript; em Kotlin fica o que precisa rodar sem a tela.

**Descartado:** juntar várias bibliotecas de terceiros, cada uma com seu ritmo de atualização, para cobrir parte da lista. Um módulo por assunto, que multiplicaria a configuração sem isolar nada.

**Consequências:** mexer no módulo exige compilar o app de novo. Os testes em Node usam um dublê do módulo; o Kotlin tem os próprios testes e o resto se confere no aparelho.
