// Compiles the page into assets/js/app.js, which build.sh packs in the APK.
import { build } from 'esbuild';

await build({
  entryPoints: ['web/app.ts'],
  outfile: 'assets/js/app.js',
  bundle: true,
  format: 'esm',
  // Android 12 ships with about this WebView. Older phones update it through the store.
  target: 'chrome91',
  minify: true,
  sourcemap: process.argv.includes('--debug') ? 'inline' : false,
  logLevel: 'info',
});
