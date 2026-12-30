# 0001: página em WebView e Java, sem Gradle

**Contexto:** são muitas telas pequenas sobre os mesmos sensores, e o build precisa ser leve.

**Decisão:** interface numa WebView, hardware em Java puro, APK montado por `build.sh` com as ferramentas do SDK.

**Por quê:** o build leva segundos e usa pouca memória. A página abre no navegador com sensores simulados.

**Descartado:** Gradle com Kotlin e Compose, pelo peso do build. React Native e parecidos, porque os sensores precisariam de módulo nativo do mesmo jeito.

**Consequências:** sem AndroidX. Biblioteca Java nova entra como `.jar` em `libs/`. O que é rápido demais para a ponte fica em buffer no Java.
