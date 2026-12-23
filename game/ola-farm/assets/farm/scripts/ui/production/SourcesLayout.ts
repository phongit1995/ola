import { FOOTER_ROOM, LIST_CHROME } from '../shared/PanelHost.constants';
import { SOURCES, TIGHT_SOURCES } from './SourcesLayout.constants';

/**
 * The ingredient sources window: roomy rows when all of them fit, otherwise tight rows and a window that ends on the
 * edge of one, so the list never stops halfway through a button.
 */
export function sourcesFit(
  available: number,
  count: number
): { size: typeof SOURCES | typeof TIGHT_SOURCES; height: number } {
  const around = LIST_CHROME + FOOTER_ROOM,
    roomy = around + SOURCES.head + count * SOURCES.row;
  if (roomy <= available + 0.5) return { size: SOURCES, height: roomy };
  const rows = Math.max(1, Math.min(count, Math.floor((available - around - TIGHT_SOURCES.head) / TIGHT_SOURCES.row)));
  return { size: TIGHT_SOURCES, height: around + TIGHT_SOURCES.head + rows * TIGHT_SOURCES.row };
}
