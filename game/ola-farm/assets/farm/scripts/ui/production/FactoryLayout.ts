import { FACTORY_LAYOUT } from './FactoryLayout.constants';

/** Shared CSS geometry keeps the host frame and the production content in the same coordinate system. */
export function factoryLayout(designWidth: number, frameWidth: number, frameHeight: number) {
  const unit = designWidth / Math.max(1, frameWidth);
  const minWidth =
    frameHeight < FACTORY_LAYOUT.shortHeight ? FACTORY_LAYOUT.shortMinWidth : FACTORY_LAYOUT.splitMinWidth;
  const split = frameWidth >= minWidth && frameHeight < FACTORY_LAYOUT.splitMaxHeight;
  const width = Math.min(
    split ? FACTORY_LAYOUT.splitWidth : FACTORY_LAYOUT.width,
    frameWidth - FACTORY_LAYOUT.screenMargin
  );
  const height = Math.min(
    split ? FACTORY_LAYOUT.splitHeight : FACTORY_LAYOUT.height,
    frameHeight - FACTORY_LAYOUT.screenMargin
  );
  return {
    unit,
    split,
    width,
    height,
    padding: FACTORY_LAYOUT.padding,
    footerBottom: FACTORY_LAYOUT.footerBottom,
  };
}
