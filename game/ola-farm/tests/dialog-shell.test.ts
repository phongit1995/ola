import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
const { componentType } = require('../tools/cocos-ids.cjs');
const { assertGraph } = require('../tools/prefab-graph.cjs');
const root = path.resolve(__dirname, '..');
const read = (file: string): any => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

test('DialogShell owns real authored native chrome, input shield and independent panel body', () => {
  const objects = read('assets/farm/prefabs/ui/DialogShell.prefab');
  assertGraph(objects);
  const get = (r: any) => objects[r.__id__];
  const node = get(objects[0].data),
    type = componentType(path.join(root, 'assets/farm/scripts/ui/shared/DialogShellView.ts'));
  const shell = node._components.map(get).find((c: any) => c.__type__ === type);
  assert.ok(shell);
  assert.ok(node._components.some((r: any) => get(r).__type__ === 'cc.BlockInputEvents'));
  const shield = node._components.map(get).find((c: any) => c.__type__ === 'cc.Graphics');
  assert.deepEqual(
    [shield._fillColor.r, shield._fillColor.g, shield._fillColor.b, shield._fillColor.a],
    [20, 24, 18, 150]
  );
  const card = get(shell.card),
    body = get(shell.body);
  assert.equal(card._name, 'GoldenIslandDialog');
  assert.equal(get(body._parent), card);
  assert.equal(body._name, 'Body');
  const frame = (key: string) =>
    read('assets/farm/bundles/golden-island-ui/images/' + key + '.png.meta').subMetas.f9941.uuid;
  for (const [key, skin] of [
    ['window', 'window'],
    ['inset', 'inset'],
  ]) {
    const sprite = get(shell[key])
      ._components.map(get)
      .find((c: any) => c.__type__ === 'cc.Sprite');
    assert.equal(sprite._spriteFrame.__uuid__, frame(skin));
    assert.equal(sprite._type, 1, key + ': native slice borders are used');
  }
  const title = get(shell.title);
  assert.equal(title.__type__, 'cc.Label');
  assert.ok(title._string && title._font.__uuid__);
  const close = get(shell.closeButton),
    button = componentType(path.join(root, 'assets/farm/scripts/render/FarmButton.ts'));
  assert.equal(close._name, 'close-panel');
  assert.equal(close._components.filter((r: any) => get(r).__type__ === button).length, 1);
  assert.ok(body._children.length, 'standalone authored preview has visible content before gameplay binds a panel');
});

test('every dialog has the same close button: same face, same distance to the corner, inside the title band', () => {
  const closeType = componentType(path.join(root, 'assets/farm/scripts/ui/shared/CloseButtonView.ts'));
  const measure = (file: string, card: string, scale: number) => {
    const objects = read(`assets/farm/prefabs/ui/${file}.prefab`);
    assertGraph(objects);
    const get = (r: any) => objects[r.__id__];
    const size = (n: any) => n._components.map(get).find((c: any) => c.__type__ === 'cc.UITransform')._contentSize;
    const view = objects.find((o: any) => o.__type__ === closeType),
      close = get(view.node),
      parent = get(close._parent);
    assert.equal(parent._name, card);
    assert.ok(close._components.some((r: any) => get(r).__type__ === 'cc.Graphics'));
    assert.equal(get(get(view.cross)._parent), close);
    const title = parent._children.map(get).find((n: any) => n._name === 'Title');
    assert.equal(title._lpos.y, close._lpos.y, 'the cross sits on the line of the title');
    return [
      view.face * scale,
      (size(parent).width / 2 - close._lpos.x) * scale,
      (size(parent).height / 2 - close._lpos.y) * scale,
    ];
  };
  const shell = measure('DialogShell', 'GoldenIslandDialog', 0.565),
    land = measure('LandPurchase', 'LandCard', 1);
  shell.forEach((value, i) => assert.ok(Math.abs(value - land[i]) < 0.5, `${value} vs ${land[i]}`));
});
