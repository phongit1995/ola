'use strict';
const { uiPrefabPath } = require('./ui-prefab-paths.cjs');
// Explicit authoring reset, never part of normal builds. Inspector edits remain the source of truth.
const { UiPrefabBuilder, assetRef, color, componentTypeByName } = require('./ui-prefab-builder.cjs');
const { assertGraph } = require('./prefab-graph.cjs');
const b = new UiPrefabBuilder('DialogShell', 1920, 1080);
b.component(b.root, 'cc.BlockInputEvents');
b.component(b.root, 'cc.Graphics', { _lineWidth: 1, _strokeColor: color([20, 24, 18, 150]), _fillColor: color([20, 24, 18, 150]), _lineJoin: 0, _lineCap: 0, _miterLimit: 10 });
const skin = key => 'bundles/golden-island-ui/images/' + key + '.png';
const card = b.node(b.root, 'GoldenIslandDialog', 0, 0, 1000, 900);
const window = b.sprite(card, 'Window', skin('window'), 0, 0, 1000, 900, { sliced: true });
const inset = b.sprite(card, 'DialogBody', skin('inset'), 0, -30, 966, 790, { sliced: true });
const title = b.label(card, 'Title', 'Nông trại', 0, 402, 780, 62, 36, [188, 66, 47], { lineHeight: 43, wrap: false, font: assetRef('fonts/hud/Baloo2-ExtraBold.ttf', 'cc.TTFFont') });
const body = b.node(card, 'Body', 0, 0, 1000, 900);
b.label(body, 'EditorPreview', 'Chọn một hoạt động trong nông trại', 0, 0, 740, 60, 28, [113, 69, 40]);
const close = b.closeButton(card, 452, 402, 88, 62);
const bindings = { card: b.reference(card), body: b.reference(body), window: b.reference(window), inset: b.reference(inset),
  title: b.reference(title, 'cc.Label'), closeButton: b.reference(close), marginX: 56, marginY: 64 };
const data = b.write(uiPrefabPath('DialogShell'), componentTypeByName('DialogShellView'), bindings);
assertGraph(data, { file: 'DialogShell.prefab' });
console.log('Authored DialogShell: ' + data.length + ' records; linked frame, inset, title, close and body.');
