'use strict';
const { uiPrefabPath } = require('./ui-prefab-paths.cjs');
// Reset the default PlotBubble artwork explicitly. Normal builds use the editable prefab as-is.
const path = require('node:path');
const { UiPrefabBuilder, assets, read, componentTypeByName } = require('./ui-prefab-builder.cjs');
const b = new UiPrefabBuilder('PlotBubble', 324, 180), r = b.root;
b.getComponent(r, 'cc.UITransform')._anchorPoint.y = 0;
const plot = (parent, name, key, x, y, w, h) => b.sprite(parent, name, `bundles/farm-plot-ui/images/${key}.png`, x, y, w, h,
  { sliced: ['bubble', 'pill', 'button'].includes(key) });
const button = node => { b.component(node, componentTypeByName('FarmButton'), { _interactable: true, _transition: 0 }); b.component(node, 'cc.BlockInputEvents'); return node; };
const price = (parent, x, y) => {
  const label = b.label(parent, 'Price', '2', x, y, 80, 48, 36, [255, 255, 255], { outline: [29, 107, 18] });
  plot(parent, 'Gem', 'gem', x + 44, y, 50, 50 * 108 / 117);
  return label;
};
const locked = b.node(r, 'Locked', 0, 0, 82, 117);
plot(locked, 'Lock', 'locked', 0, 62.5, 82, 109);
b.getComponent(price(locked, 0, 28), 'cc.Label')._string = '1';
const unlock = button(b.node(locked, 'Unlock', 0, 62.5, 82, 109));
const ready = b.node(r, 'Ready', 0, 0, 88, 106);
plot(ready, 'ReadyFrame', 'ready', 0, 57, 88, 98);
const index = read(path.join(assets, '../resources/ported/asset-index.json'));
const crop = b.sprite(ready, 'CropIcon', `../resources/${index['assets/sprites/1.wheat.png']}.png`, 0, 63, 46, 46);
const amount = b.label(ready, 'Amount', 'x3', 0, 29, 60, 36, 26, [208, 87, 18]);
const harvest = button(b.node(ready, 'Harvest', 0, 57, 88, 98));
const growing = b.node(r, 'Growing', 0, 0, 324, 180);
plot(growing, 'Panel', 'bubble', 0, 63, 200, 110);
const name = b.label(growing, 'Name', 'Lúa mì', 0, 94.4, 184, 46, 36, [155, 65, 47]);
plot(growing, 'Pill', 'pill', 0, 41.6, 177.3, 43.3);
plot(growing, 'Clock', 'clock', -54, 41.6, 44, 37);
const time = b.label(growing, 'Time', '01:42', 28.9, 41.6, 120, 40, 32, [208, 87, 18]);
const caption = (parent, text, x, y, w, h, size) =>
  b.label(parent, 'Title', text, x, y, w, h, size, [255, 255, 255], { outline: [29, 107, 18] });
const finish = button(plot(growing, 'Finish', 'button', 0, 155.587, 232, 56));
const finishTitle = caption(finish, 'Chín ngay', -54, 1, 112, 40, 24);
const finishPrice = b.label(finish, 'Price', '2', 42, 0, 62, 48, 32, [255, 255, 255], { outline: [29, 107, 18] });
plot(finish, 'Gem', 'gem', 90, 1.793, 38, 38 * 108 / 117);
const cancel = button(b.node(growing, 'Cancel', 152, 155.587, 60, 60));
plot(cancel, 'Back', 'bubble', 2, -12, 72, 98);
const cancelTitle = b.label(cancel, 'Title', 'Hủy', 2, -42, 64, 28, 22, [155, 65, 47]);
const shovel = read(path.join(assets, `../resources/${index['data/unity/resources-186.png']}.png.meta`));
const size = shovel.subMetas.f9941.userData;
b.sprite(cancel, 'Icon', `../resources/${index['data/unity/resources-186.png']}.png`, 2, 4, 54 * size.width / Math.max(size.width, size.height), 54 * size.height / Math.max(size.width, size.height));
b.objects[locked]._active = false; b.objects[ready]._active = false;
b.write(uiPrefabPath('PlotBubble'), componentTypeByName('PlotBubbleView'), {
  locked: b.reference(locked), ready: b.reference(ready), growing: b.reference(growing), unlockButton: b.reference(unlock),
  harvestButton: b.reference(harvest), finishButton: b.reference(finish), cancelButton: b.reference(cancel),
  cropIcon: b.reference(crop, 'cc.Sprite'), amount: b.reference(amount, 'cc.Label'), cropName: b.reference(name, 'cc.Label'),
  time: b.reference(time, 'cc.Label'), price: b.reference(finishPrice, 'cc.Label'),
  finishTitle: b.reference(finishTitle, 'cc.Label'), cancelTitle: b.reference(cancelTitle, 'cc.Label'),
});
console.log('Authored PlotBubble: locked, ready and growing states.');
