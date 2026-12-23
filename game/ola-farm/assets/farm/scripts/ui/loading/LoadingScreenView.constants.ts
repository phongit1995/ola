import type { ArtLoadProgress } from '../../render/types/Art.types';
import type { StringKey } from '../../core/i18n/I18n.types';

/** String key shown for each loading phase. */
export const STATUS: Record<ArtLoadProgress['phase'], StringKey> = {
  data: 'loading.data',
  town: 'loading.town',
  ported: 'loading.ported',
  'town-ui': 'loading.townUi',
  'plot-ui': 'loading.plotUi',
  'island-ui': 'loading.islandUi',
  ready: 'loading.ready',
};

/** How long "asking Ola again" stays on the button after a tap. */
export const ASK_AGAIN_SECONDS = 3;

/**
 * The explanation under the button, in design units; `least` is its smallest letter size in CSS pixels. Raised
 * letters start at the top of their box, `raisedGap` under the button.
 */
export const ACCOUNT_NOTE = { size: 22, height: 64, top: -96, least: 11, raisedGap: 6 } as const;
