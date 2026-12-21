import type { BootNoticePort } from './BootNotice.types';

export function bootNotice(): BootNoticePort | null {
  return (globalThis as { olaFarmBoot?: BootNoticePort }).olaFarmBoot ?? null;
}
