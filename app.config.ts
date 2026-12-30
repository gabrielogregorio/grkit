import type { ExpoConfig } from 'expo/config';
import { version } from './package.json';

const PAPER = '#E3E4E0';
/** Installs beside the released app instead of replacing it. */
const preview = process.env.GRKIT_VARIANT === 'preview';

const config: ExpoConfig = {
  name: preview ? 'GRKit teste' : 'GRKit',
  slug: 'grkit',
  version,
  scheme: 'grkit',
  platforms: ['android'],
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  android: {
    package: preview ? 'com.grkit.app.preview' : 'com.grkit.app',
    versionCode: 16,
    adaptiveIcon: { foregroundImage: './assets/icon-foreground.png', backgroundColor: PAPER },
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-status-bar',
    ['expo-splash-screen', { image: './assets/icon-foreground.png', backgroundColor: PAPER, imageWidth: 200 }],
    ['expo-build-properties', { android: { minSdkVersion: 29, buildArchs: ['arm64-v8a', 'x86_64'] } }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
