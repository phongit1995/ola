import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sourcesFit } from '../assets/farm/scripts/ui/production/SourcesLayout';
import { SOURCES, TIGHT_SOURCES } from '../assets/farm/scripts/ui/production/SourcesLayout.constants';
import { FOOTER_ROOM, LIST_CHROME } from '../assets/farm/scripts/ui/shared/PanelHost.constants';

test('the ingredient sources window always ends on the edge of a row', () => {
  const around = LIST_CHROME + FOOTER_ROOM;
  for (let available = 300; available <= 1400; available += 7)
    for (let count = 1; count <= 14; count++) {
      const { size, height } = sourcesFit(available, count),
        rows = (height - around - size.head) / size.row,
        at = `${available} · ${count}`;
      assert.ok(Number.isInteger(rows) && rows >= 1 && rows <= count, at);
      if (size === SOURCES) assert.equal(rows, count, at);
      else assert.ok(around + SOURCES.head + count * SOURCES.row > available, at);
      // Never taller than the screen, unless not even one tight row fits.
      if (available >= around + TIGHT_SOURCES.head + TIGHT_SOURCES.row) assert.ok(height <= available + 0.5, at);
    }
});
