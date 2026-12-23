/**
 * Writes the farm's balance, geometry and a rules parity fixture into the Go server, which decides with them.
 * Run after changing any farm JSON, layout or rule: `npm run server:data`; `--check` only compares.
 */
import fs from 'node:fs';
import path from 'node:path';
import { catalogVersion, serverCatalog } from '../assets/farm/scripts/core/ServerCatalog';
import { stockCatalog } from '../assets/farm/scripts/core/FarmCatalog';
import { penNames } from '../assets/farm/scripts/core/constants/HusbandryDefaults';
import { loadFarmCatalog } from './load-farm-catalog';
import { parityFixture } from './farm-parity';

const target = path.join(__dirname, '../../../server/internal/game/games/farm');
const catalog = loadFarmCatalog();
const names = <T extends { name: string }>(list: T[] | undefined, id: (entry: T) => string | number) =>
  Object.fromEntries((list ?? []).map(entry => [String(id(entry)), entry.name]));
const files: Record<string, string> = {
  'catalog.gen.json': JSON.stringify({ version: catalogVersion(catalog), ...serverCatalog(catalog) }) + '\n',
  'names.gen.json':
    JSON.stringify({
      items: names(stockCatalog(catalog), item => item.key),
      recipes: names(catalog.products, recipe => recipe.id),
      machines: names(catalog.machineTypes, machine => machine.id),
      animals: names(catalog.livestock, animal => animal.key),
      pens: penNames,
    }) + '\n',
  'testdata/parity.json': JSON.stringify(parityFixture(catalog)) + '\n',
};
/** Players' farms name these ids; the server refuses to open a farm holding one it does not know. */
interface Named {
  id?: number;
  key?: string;
  plot?: number;
  sites?: { buildingId: string }[];
}
const ids = (data: Record<string, Named[]>) =>
  ['fields', 'items', 'crops', 'recipes', 'animals', 'machines', 'pens'].flatMap(list =>
    data[list].flatMap(entry => [
      `${list}/${entry.id ?? entry.key ?? entry.plot}`,
      ...(entry.sites ?? []).map(site => `sites/${site.buildingId}`),
    ])
  );
const catalogFile = path.join(target, 'catalog.gen.json');
if (fs.existsSync(catalogFile)) {
  const now = new Set(ids(JSON.parse(files['catalog.gen.json'])));
  const gone = ids(JSON.parse(fs.readFileSync(catalogFile, 'utf8'))).filter(id => !now.has(id));
  if (gone.length) {
    console.error(`Không được bỏ id mà nông trại của người chơi có thể đang dùng: ${gone.join(', ')}.`);
    process.exit(1);
  }
}
const stale: string[] = [];
for (const [name, text] of Object.entries(files)) {
  const file = path.join(target, name);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) stale.push(name);
    continue;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  console.log(`${path.relative(process.cwd(), file)} · ${(text.length / 1024).toFixed(0)} KB`);
}
if (stale.length) {
  console.error(`Dữ liệu nông trại trên server đã cũ (${stale.join(', ')}); chạy npm run server:data.`);
  process.exit(1);
}
