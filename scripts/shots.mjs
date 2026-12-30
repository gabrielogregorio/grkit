// Opens every tool in one headless page with the sensor simulator, collects script errors and layout overflow, saves screenshots.
// Usage: PLAYWRIGHT=<path to a node_modules that has playwright> node scripts/shots.mjs <output folder>
import { createRequire } from 'node:module';
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(path.join(process.env.PLAYWRIGHT || process.cwd(), 'x.js'));
const { chromium } = require('@playwright/test');
const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets');
const output = path.resolve(process.argv[2] || 'build/shots');
mkdirSync(output, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((request, response) => {
  if (request.url.startsWith('/tiles/')) {
    response.writeHead(200, { 'content-type': 'image/svg+xml' }).end(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e8e4d8" stroke="#9a9"/><text x="40" y="130" font-size="24">${request.url.slice(7, -4)}</text></svg>`);
    return;
  }
  const file = path.join(assets, path.normalize(new URL(request.url, 'http://x').pathname));
  if (!existsSync(file) || !path.extname(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const errors = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--disable-gpu', '--renderer-process-limit=1', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try {
  const session = async (steps) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1.5, hasTouch: true });
    const page = await context.newPage();
    let where = 'start';
    page.on('pageerror', (error) => errors.push(`${where}: ${error.message}`));
    page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('404')) { errors.push(`${where}: ${message.text()}`); } });
    const shot = async (name, wait = 600) => {
      where = name;
      await page.waitForTimeout(wait);
      if (await page.evaluate(() => [...document.querySelectorAll('.body, .sheet')].some((element) => element.scrollWidth > element.clientWidth + 1))) {
        errors.push(`${name}: horizontal overflow`);
      }
      await page.screenshot({ path: path.join(output, `${name}.png`) });
    };
    const open = (id) => page.evaluate((tool) => window.__open(tool), id);
    const press = (label) => page.getByRole('button', { name: label, exact: true }).first().click();
    const back = () => page.evaluate(() => window.__back());
    const pose = (vector) => page.evaluate((value) => { window.__pose = value; }, vector);
    const theme = async (name) => { await page.evaluate((value) => localStorage.setItem('grkit.theme', `"${value}"`), name); await page.reload(); };
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await theme('light');
    await steps({ page, shot, open, press, back, pose, theme });
    await context.close();
  };
  const measuring = async ({ page, shot, open, press, back, pose, theme }) => {
    await shot('home');
    await open('compass'); await shot('compass', 2500); await press('Posição'); await shot('place', 1200); await press('Usar minha posição'); await shot('compass-placed');
    await open('map'); await shot('map', 900); await page.locator('.map canvas').click({ position: { x: 90, y: 90 } }); await shot('map-pin', 500); await page.locator('.place-search input').fill('araçatuba'); await press('Buscar'); await shot('map-results', 500);
    const gps = (value) => page.evaluate((state) => { window.__gps = state; }, value);
    await gps({ fix: null, enabled: false }); await shot('map-off', 700); await open('speed'); await gps({ fix: null, satellitesVisible: 11, satellitesStrong: 2, satellitesUsed: 0 }); await shot('speed-searching', 2500); await gps({});
    await open('level'); await shot('level-flat', 1200); await press('Fio de prumo'); await shot('level-lying');
    await pose([0.6, 9.78, 0.9]); await shot('level-plumb', 1500); await press('Horizonte'); await shot('level-edge'); await press('Bolha'); await shot('level-standing', 500);
    await pose([9.78, -0.6, 0.25]); await shot('level-landscape', 1500); await pose([0.01, 9.8, 0.01]); await shot('level-level', 1800); await press('Calibrar'); await shot('level-calibrate', 300); await back(); await pose(null);
    await open('ruler'); await shot('ruler'); await press('Área'); await shot('ruler-area'); await press('Ângulo'); await shot('ruler-angle'); await press('Calibrar com um cartão'); await shot('ruler-calibrate');
    await open('light'); await shot('light', 1500); await open('metal'); await shot('metal', 2600); await press('Ajustar sozinho'); await shot('metal-learning', 600); await back(); await press('Restaurar padrão'); await shot('reset', 300); await back();
    await open('sound'); await shot('sound', 1200); await press('Afinador'); await shot('tuner', 1000);
    await open('sensors'); await shot('sensors', 1200); await page.locator('.list button').first().click(); await shot('sensor-detail', 1200);
    await open('device'); await shot('device', 1500); await theme('dark'); await shot('dark-home'); await open('compass'); await shot('dark-compass'); await open('level'); await shot('dark-level', 1000);
  };
  const daily = async ({ page, shot, open, press, back }) => {
    await open('speed'); await press('Iniciar viagem'); await shot('speed', 1500); await page.setViewportSize({ width: 800, height: 360 }); await shot('speed-landscape');
    await page.setViewportSize({ width: 360, height: 800 }); await open('windshield'); await shot('windshield');
    await page.evaluate(() => localStorage.setItem('grkit.speedLimit', '60')); await page.setViewportSize({ width: 800, height: 360 }); await press('Começar'); await shot('windshield-running'); await press('Espelhar'); await press('Girar'); await shot('windshield-straight', 5500); await page.locator('.full').click(); await press('Girar'); await press('Espelhar'); await back(); await page.evaluate(() => localStorage.removeItem('grkit.speedLimit')); await page.setViewportSize({ width: 360, height: 800 }); await open('speed');
    await press('Viagem'); await shot('speed-trip'); await press('Satélites'); await shot('speed-sky'); await press('Painel'); await press('Limite'); await shot('speed-limit', 300); await back();
    await press('Encerrar'); await page.locator('.sheet .primary').click(); await shot('speed-detail'); await back(); await press('Histórico'); await shot('speed-history');
    await open('motion'); await shot('motion', 1500); await press('Força G'); await shot('motion-force'); await press('Vibração'); await shot('motion-shake', 3000);
    await open('seismo'); await page.waitForTimeout(5000); await press('Simular'); await shot('seismo-simulate', 300); await press('Forte, derruba coisas'); await shot('seismo-needle', 10500); await press('Tambor'); await shot('seismo-drum', 600); await press('Ajustes'); await shot('seismo-settings', 300); await back(); await open('motion'); await open('seismo'); await press('Histórico'); await shot('seismo-history', 300); await page.locator('.sheet .list button').first().click(); await shot('seismo-record', 400); await back();
    await open('steps'); await shot('steps', 2000);
    await open('scanner'); await shot('scanner', 1200);
    const code = async (name, text, format) => { await page.evaluate((value) => { window.__codes = [value]; }, { text, format }); await shot(name, 900); await page.evaluate(() => { window.__codes = []; }); await back(); await page.waitForTimeout(250); };
    await code('scan-boleto', '34196166700000123451101234567880057123457000', 'ITF'); await code('scan-wifi', 'WIFI:T:WPA;S:Casa;P:segredo;;', 'QR_CODE'); await code('scan-link', 'https://exemplo.com.br/pagina', 'QR_CODE');
    await press('Histórico'); await shot('scan-history', 300); await back(); await shot('scanner-after', 200);
    await open('taps'); await shot('taps', 300); await page.evaluate(() => { window.__tapsEnabled = true; }); await press('Em sequência'); await press('Por vezes'); await shot('taps-sequence', 700);
    await page.locator('.body').evaluate((element) => { element.scrollTop = 9999; }); await page.locator('.tap-pad').click(); await shot('taps-end', 200);
    await open('night'); await press('Ligar filtro'); await shot('night', 300); await press('Pelo sol'); await press('Leitura'); await shot('night-sun', 300); await press('Por horário'); await page.locator('.body').evaluate((element) => { element.scrollTop = 9999; }); await shot('night-hours', 300);
    await open('stopwatch'); await press('Iniciar'); await page.waitForTimeout(500); await press('Volta'); await page.waitForTimeout(300); await press('Volta'); await shot('stopwatch', 300);
    await open('timer'); await press('5 min'); await press('10 min'); await shot('timer', 300);
    await open('counters'); await press('Somar em Contador'); await shot('counters', 200); await press('Novo contador'); await shot('counters-edit', 300);
    await open('torch'); await shot('torch', 200); await open('morse'); await shot('morse', 300); await open('converter'); await shot('converter', 200); await open('checkup'); await shot('checkup', 200);
    await page.getByRole('button', { name: /Botões de volume/ }).click(); await page.evaluate(() => { window.__event('key', 'up'); window.__event('key', 'down'); }); await shot('checkup-passed', 1200);
    await open('screens'); await shot('screens', 200);
    for (const name of ['Pixels mortos', 'Tela marcada', 'Toque na tela inteira', 'Vários dedos', 'Fluidez', 'Degradê', 'Preto e branco extremos', 'Nitidez', 'Brilho']) {
      await page.getByRole('button', { name: new RegExp(name) }).click(); await shot(`test-${name.split(' ')[0].toLowerCase()}`, name === 'Fluidez' ? 1200 : 250); await back();
    }
  };
  await Promise.all([session(measuring), session(daily)]);
} finally {
  await browser.close();
  server.close();
}
console.log(errors.length ? [...new Set(errors)].join('\n') : 'no script errors, no overflow');
