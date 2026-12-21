#!/usr/bin/env node
// Chụp các form của Ola Farm trên nhiều cỡ màn hình rồi ghép thành bảng ảnh để xem một lượt.
// node capture.cjs --out <thư mục ngoài repo> [--sizes 390x844,844x390] [--screens pen,factory] [--lang en]
// Bản build được chụp: game/public/ola-farm, nên phải chạy `pnpm -C game build:farm` trước.
const fs = require('fs'),
  http = require('http'),
  path = require('path');
const repo = path.resolve(__dirname, '../../../..'),
  build = path.join(repo, 'game/public/ola-farm');
const { chromium } = require(path.join(repo, 'game/ola-farm/node_modules/playwright'));

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(' ')
    .split('--')
    .filter(Boolean)
    .map(part => part.trim().split(/\s+/))
);
if (!args.out) throw Error('Thiếu --out <thư mục>');
const out = path.resolve(args.out);
if (out.startsWith(repo + path.sep)) throw Error('Ảnh chụp không để trong repo; chọn thư mục khác cho --out.');
const sizes = (args.sizes ?? '320x568,360x640,390x844,480x320,667x375,844x390,820x1180')
  .split(',')
  .map(size => size.split('x').map(Number));
const wanted = args.screens?.split(',');
const lang = args.lang ?? 'vi';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
};
const server = http.createServer((request, response) => {
  const file = path.join(build, decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (!file.startsWith(build) || !fs.existsSync(file) || fs.statSync(file).isDirectory())
    return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(response);
});

async function boot(page) {
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?lang=${lang}`);
  for (let i = 0; i < 200; i++) {
    const ready = await page
      .evaluate(async () => {
        const cc = await System.import('cc'),
          app = cc.director.getScene().getChildByName('Canvas').getComponent('GameApp');
        if (!app.initialized) return false;
        Object.assign(window, { __cc: cc, __app: app });
        return true;
      })
      .catch(() => false);
    if (ready) return;
    await page.waitForTimeout(200);
  }
  throw Error('Game không khởi động');
}

/** Nông trại level 22: đủ máy, chuồng, hàng trong kho; chỉ tồn tại trong trang đang chụp. */
const fixture = () => {
  const app = __app,
    act = action => app.act(action),
    // Mỗi lệnh thay hẳn app.game, nên luôn đọc lại từ app; đừng giữ tham chiếu cũ.
    plot = id => app.game.state.plots.find(p => p.id === id),
    machine = id => app.game.state.machines.find(m => m.id === id),
    feed = (id, index) => act({ type: 'feedAnimals', plot: id, animal: plot(id).residents.animals[index].id });
  act({ type: 'dismissGuide' });
  const { state, catalog, machineTypes } = app.game;
  while (app.game.progress.level < 22) state.xp += 50;
  state.rewardedLevel = 22;
  state.coins = 950000;
  state.diamonds = 900;
  for (const key of Object.keys(catalog.economy.items)) state.inventory[key] = state.produced[key] = 60;
  // Máy thức ăn (5) phải có trước các máy khác.
  for (const type of [5, ...machineTypes.map(type => type.id).filter(id => id !== 5)])
    act({ type: 'buyMachine', machineType: type });
  const pens = app.game.state.plots
    .filter(p => p.group !== 'crop' && app.game.isActivePlot(p))
    .map(p => p.id)
    .filter(id => act({ type: 'buyPen', plot: id }));
  for (const id of pens) for (let slot = 1; slot < 4; slot++) act({ type: 'expandPen', plot: id, slot });
  const pen = pens[0],
    otherPen = pens[2] ?? pen;
  feed(pen, 0);
  app.game.tick(2000);
  feed(pen, 1);
  if (otherPen !== pen) act({ type: 'feedAnimals', plot: otherPen });
  const [mill, other] = app.game.state.machines.map(m => m.id),
    recipe = catalog.products.find(r => r.machine === machine(mill).type).id;
  machine(mill).capacity = 5;
  for (let i = 0; i < 6; i++) {
    act({ type: 'produce', recipe, machine: mill });
    if (!i) app.game.tick(400);
  }
  app.toastView.hide();
  app.levelUp.hide();
  return { pen, otherPen, mill, other };
};

const SCREENS = ids => [
  ['pen-mixed', 'livestock', { penId: ids.pen }],
  ['pen-working', 'livestock', { penId: ids.otherPen }],
  ['factory-idle', 'factory', { machineId: ids.other }],
  ['factory-full', 'factory', { machineId: ids.mill }],
  ['stock', 'inventory', {}],
  ['quick-sale', 'inventory-sales', {}],
  ['shop-buildings', 'shop', { shopTab: 'buildings' }],
  ['shop-animals', 'shop', { shopTab: 'animals' }],
  ['industries', 'industries', {}],
  ['industry', 'industry', { machineType: 4 }],
  ['plots', 'plots', {}],
  ['coins', 'coins', {}],
  ['gems', 'gems', {}],
  ['menu', 'pause', {}],
  ['help', 'help', {}],
  ['restart', 'restart-confirm', {}],
];

async function capture(browser, [width, height]) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }),
    page = await context.newPage(),
    size = `${width}x${height}`,
    shots = [];
  page.on('pageerror', error => console.log(size, 'LỖI', error.message));
  page.on('console', message => message.type() === 'error' && console.log(size, 'LỖI', message.text()));
  await boot(page);
  const ids = await page.evaluate(fixture);
  for (const [name, view, options] of SCREENS(ids)) {
    if (wanted && !wanted.some(key => name.startsWith(key))) continue;
    await page.evaluate(
      ([view, options]) => {
        __app.panels.hide();
        __app.toastView.hide();
        __app.levelUp.hide();
        __app.open(view, options);
      },
      [view, options]
    );
    await page.waitForTimeout(450);
    const file = path.join(out, `${size}-${name}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
    shots.push(file);
  }
  await context.close();
  const sheet = await browser.newPage({ viewport: { width: 1900, height: 600 } }),
    columns = width > height ? 4 : 6;
  await sheet.setContent(
    `<body style="margin:0;display:grid;grid-template-columns:repeat(${columns},1fr);gap:6px;align-items:start;font:13px sans-serif">` +
      shots
        .map(
          file =>
            `<div>${path.basename(file, '.jpg')}<img style="width:100%;display:block" src="data:image/jpeg;base64,${fs.readFileSync(file, 'base64')}"></div>`
        )
        .join('')
  );
  await sheet.screenshot({ path: path.join(out, `sheet-${size}.jpg`), type: 'jpeg', quality: 85, fullPage: true });
  await sheet.close();
  console.log(size, shots.length, 'màn');
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ args: ['--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  let failed = false;
  try {
    for (let i = 0; i < sizes.length; i += 4)
      await Promise.all(
        sizes.slice(i, i + 4).map(size =>
          capture(browser, size).catch(error => {
            failed = true;
            console.log(size.join('x'), 'HỎNG', error.message);
          })
        )
      );
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(failed ? 1 : 0);
})();
