import avatarFrames from './avatarFrames.json';
import type { AvatarFrame, AvatarFrameReward } from '../types/lib.type';
import { canShowAvatarFrame } from './avatarFrameLayout';

export type { AvatarFrame, AvatarFrameReward } from '../types/lib.type';

export const AVATAR_FRAMES: readonly AvatarFrame[] = avatarFrames;

const AVATAR_FRAMES_BY_ID = new Map(AVATAR_FRAMES.map((frame) => [frame.id, frame]));

export function avatarFrameById(id: string | null | undefined): AvatarFrame | undefined {
  if (id == null || id === '') return undefined;
  return AVATAR_FRAMES_BY_ID.get(id);
}

export function visibleAvatarFrame(slot: number, frameId: string | null | undefined): AvatarFrame | undefined {
  return canShowAvatarFrame(slot, frameId) ? avatarFrameById(frameId) : undefined;
}

export function avatarFrameLabel(frameId: string): string {
  const name = avatarFrameById(frameId)?.name ?? '';
  return name !== '' ? name : `#${frameId}`;
}

export function avatarFrameReward(
  frameId: string | null | undefined,
  label?: string | null,
): AvatarFrameReward | null {
  const frame = avatarFrameById(frameId);
  if (frame == null) return null;
  return { url: frame.url, label: label != null && label !== '' ? label : avatarFrameLabel(frame.id) };
}

export function ownedAvatarFrameKey(frame: { id?: string; frameId: string }): string {
  return frame.id ?? frame.frameId;
}
