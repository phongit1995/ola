import type { FarmState } from '../../core/types/StateTypes';
import type { BuildingPosition } from '../../core/types/BuildingTypes';
import {
  FARM_LAYOUT,
  buildingPosition,
  canMoveBuilding,
  moveError,
  movedLayout,
  snapPosition,
} from '../../core/BuildingPlacement';
import { EMPTY_LAYOUT } from '../../core/constants/PlacementDefaults';
import { t } from '../../core/i18n/I18n';
import { contentName } from '../../core/i18n/LocalizeContent';

/** A draft lives here only; production state changes exclusively through moveBuilding. */
export class BuildingMoveController {
  active = false;
  selected: string | null = null;
  candidate: BuildingPosition | null = null;
  error: string | null = null;
  private offset: BuildingPosition | null = null;
  /** `label`: the name the map shows for a building, where it has one of its own. */
  constructor(
    private state: () => FarmState,
    private label: (id: string) => string | null = () => null
  ) {}
  position(id: string): BuildingPosition {
    return this.active && this.selected === id && this.candidate
      ? this.candidate
      : buildingPosition(id, this.state().buildingLayout ?? EMPTY_LAYOUT);
  }
  start(): void {
    this.cancel();
    this.active = true;
  }
  finish(): void {
    this.cancel();
    this.active = false;
  }
  cancel(): void {
    this.selected = null;
    this.candidate = null;
    this.offset = null;
    this.error = null;
  }
  select(id: string): boolean {
    if (!this.active || !canMoveBuilding(this.state(), id)) return false;
    this.cancel();
    this.selected = id;
    this.candidate = { ...this.position(id) };
    return true;
  }
  grab(point: BuildingPosition): void {
    if (!this.candidate) return;
    this.offset = { x: point.x - this.candidate.x, y: point.y - this.candidate.y };
  }
  release(): void {
    this.offset = null;
  }
  get dragging(): boolean {
    return this.offset !== null;
  }
  drag(point: BuildingPosition): void {
    if (!this.offset || !this.selected) return;
    const p = snapPosition({ x: point.x - this.offset.x, y: point.y - this.offset.y });
    if (p.x === this.candidate?.x && p.y === this.candidate?.y) return;
    this.candidate = p;
    const state = this.state();
    this.error = moveError(movedLayout(state.buildingLayout!, this.selected, p), state, this.selected, this.label);
  }
  get changed(): boolean {
    if (!this.selected || !this.candidate) return false;
    const p = buildingPosition(this.selected, this.state().buildingLayout!);
    return p.x !== this.candidate.x || p.y !== this.candidate.y;
  }
  get canPlace(): boolean {
    return this.active && this.changed && !this.error;
  }
  get message(): string {
    if (!this.selected) return t('move.hintPick');
    return this.error ?? t('move.hintDrag');
  }
  get title(): string {
    const name = FARM_LAYOUT.buildings.find(b => b.id === this.selected)?.name;
    return (this.selected && this.label(this.selected)) || (name ? contentName(name) : t('move.title'));
  }
}
