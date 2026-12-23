import { _decorator, Button, EventTouch, Node, Vec2 } from 'cc';
import { acceptTap } from './Metrics';

const { ccclass } = _decorator;
/** Design units a finger may drift before a press turns into a map drag instead of a tap. */

/**
 * The engine Button with two farm rules: dragging away from the press point cancels the tap, and a quick second tap
 * at the same place never lands on a different control.
 */
@ccclass('FarmButton')
export class FarmButton extends Button {
  dragSlop = 10;
  /** Drawn grey, yet a tap still asks the game, which answers with what is missing. */
  waiting = false;
  /** The control ID; a larger touch area answers for the control it presses, whenever that one gets its ID. */
  guardKey = '';
  guardFor: Node | null = null;
  private pressPoint = new Vec2();
  private tracking = false;

  protected _onTouchBegan(event?: EventTouch): void {
    super._onTouchBegan(event);
    if (event && this.interactable) {
      event.getUILocation(this.pressPoint);
      this.tracking = true;
    }
  }

  protected _onTouchMove(event?: EventTouch): void {
    if (event && this.tracking && Vec2.distance(this.pressPoint, event.getUILocation()) > this.dragSlop) {
      this.tracking = false;
      super._onTouchCancel(event);
      return;
    }
    super._onTouchMove(event);
  }

  protected _onTouchEnded(event?: EventTouch): void {
    const pressed = this.tracking;
    this.tracking = false;
    const key = this.guardFor?.getComponent(FarmButton)?.guardKey ?? this.guardKey;
    if (pressed && event && !acceptTap(key, event.getUILocation())) {
      super._onTouchCancel(event);
      return;
    }
    super._onTouchEnded(event);
  }
  protected _onTouchCancel(event?: EventTouch): void {
    this.tracking = false;
    super._onTouchCancel(event);
  }
}
