# 0004: Expo e React Native

Troca a [0001](0001-webview-java-no-gradle.md) e a [0002](0002-typescript-esbuild.md).

**Contexto:** a página em WebView com hardware em Java deixava o app em duas linguagens, com uma ponte escrita à mão entre elas, e dependia da versão da WebView de cada aparelho.

**Decisão:** Expo e React Native, em TypeScript. Kotlin só no que o Android não oferece de outro jeito (toque automático, filtro sobre a tela, serviço em segundo plano), num módulo Expo do projeto.

**Por quê:** sensores, GPS, câmera e armazenamento já têm biblioteca mantida pelo Expo, então a ponte própria some. A tela usa componentes do Android, sem depender da WebView. Existe caminho para iOS se um dia fizer sentido.

**Descartado:** Kotlin com Compose, bom para Android mas sem reaproveitar a lógica já escrita em TypeScript. Continuar na WebView, pela ponte e pelos defeitos de versão.

**Consequências:** o APK passa de menos de 1 MB para dezenas de MB, e o build agora usa Gradle. O Android 12 ou mais novo segue atendido.
