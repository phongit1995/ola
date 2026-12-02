import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronRightIcon,
  FullScreenOverlay,
  ImageCropOverlay,
  ScreenHeader,
} from '@components';
import {
  MIN_IMAGE_SOURCE,
  THEME_OPTIONS,
  WALLPAPER_ASPECT,
  VIP_PRIVACY_DISPLAY,
  VIP_PRIVACY_KEYS,
} from '@constants';
import { compressImageForUpload, imageUploadErrorText, toast, validatedImageObjectUrl } from '@lib';
import { UserService, VipService } from '@services';
import type { GiftWallPrivacy, ThemeId, UserSettings } from '@app-types';
import { useSettingsStore } from '@ola/shared/stores/settingsStore';
import { useThemeStore } from '@ola/shared/stores/themeStore';
import { useDownloadGuideStore } from '@/store/downloadGuideStore';
import iconPrivacy from '@/assets/icons/settings/icon-privacy.webp';
import iconNotification from '@/assets/icons/settings/icon-notification.webp';
import iconAppearance from '@/assets/icons/settings/icon-appearance.webp';


const GIFT_WALL_PRIVACY_OPTIONS = [
  { value: 2, labelKey: 'settings.vipPrivacyMine' },
  { value: 1, labelKey: 'settings.optFriends' },
  { value: 0, labelKey: 'settings.optAll' },
] as const satisfies readonly { value: GiftWallPrivacy; labelKey: string }[];

function SectionIcon({ src }: { src: string }) {
  return <img src={src} alt="" className="h-5 w-auto object-contain" />;
}

function ImageIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M21 5v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2ZM5 19h14l-4.5-6-3.5 4.5-2.5-3L5 19Zm3.5-8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
    </svg>
  );
}

function AppDownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4.5 w-4.5"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M5 20h14v-2H5v2ZM19 9h-4V3H9v6H5l7 7 7-7Z" />
    </svg>
  );
}

function ToggleSwitch({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onChange}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
        on ? 'bg-ola-primary' : 'bg-black/20'
      }`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
          on ? 'left-5.5' : 'left-0.5'
        }`}
      />
    </button>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex shrink-0 rounded-lg border border-black/10 bg-white p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-md px-2.5 py-1 text-[13px] leading-tight transition-colors ${
            value === option.value
              ? 'bg-ola-primary font-semibold text-ola-on-primary'
              : 'text-black/70'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function ThemeSwatches({
  value,
  onChange,
}: {
  value: ThemeId;
  onChange: (value: ThemeId) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 items-center gap-2">
      {THEME_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-label={t(`settings.theme_${option.id}`)}
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          style={{ backgroundColor: option.swatch }}
          className={`h-7 w-7 rounded-full transition ${
            value === option.id
              ? 'ring-2 ring-black/45 ring-offset-2'
              : 'ring-1 ring-black/10'
          }`}
        />
      ))}
    </div>
  );
}

function SettingRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-black/6 px-4 py-3 last:border-b-0">
      <span className="min-w-0 flex-1 text-sm text-black/80">{label}</span>
      {children}
    </div>
  );
}

function SettingsCard({
  icon,
  index,
  title,
  children,
}: {
  icon: ReactNode;
  index: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <header className="flex items-center gap-2 border-b border-black/6 bg-ola-primary/5 px-4 py-3 text-ola-primary-ink">
        {icon}
        <h2 className="text-base font-bold">
          {index}. {title}
        </h2>
      </header>
      <div>{children}</div>
    </section>
  );
}

export function SettingsPage({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const openDownloadGuide = useDownloadGuideStore((s) => s.open);
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [vipPrivacy, setVipPrivacy] = useState<number | null>(null);
  const [vipPrivacyDraft, setVipPrivacyDraft] = useState(0);
  const [vipTouched, setVipTouched] = useState(false);
  const vipTouchedRef = useRef(false);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const cropSrcRef = useRef<string | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [uploadingWallpaper, setUploadingWallpaper] = useState(false);

  useEffect(
    () => () => {
      if (cropSrcRef.current != null) URL.revokeObjectURL(cropSrcRef.current);
    },
    []
  );

  useEffect(() => {
    let active = true;
    VipService.store({ limit: 1 })
      .then((res) => {
        if (!active) return;
        setVipPrivacy(res.privacy);
        if (!vipTouchedRef.current) setVipPrivacyDraft(res.privacy);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const settingsDirty = useMemo(
    () =>
      (Object.keys(draft) as (keyof UserSettings)[]).some(
        (key) => draft[key] !== settings[key]
      ),
    [draft, settings]
  );
  const vipDirty = vipTouched && vipPrivacyDraft !== vipPrivacy;
  const dirty = settingsDirty || vipDirty;

  const vipPrivacyKey =
    VIP_PRIVACY_KEYS[vipPrivacyDraft] ?? VIP_PRIVACY_KEYS[0];

  function setField<K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K]
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function clearCropSrc() {
    if (cropSrcRef.current != null) URL.revokeObjectURL(cropSrcRef.current);
    cropSrcRef.current = null;
    setCropSrc(null);
  }

  async function pickWallpaper(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (picked == null) return;
    const url = await validatedImageObjectUrl(picked, MIN_IMAGE_SOURCE, {
      tooSmall: t('wallpaper.tooSmall'),
      error: t('wallpaper.error'),
    });
    if (url == null) return;
    clearCropSrc();
    cropSrcRef.current = url;
    setCropSrc(url);
  }

  async function uploadWallpaper(cropped: File) {
    setUploadingWallpaper(true);
    try {
      const uploaded = await UserService.uploadAvatar(
        await compressImageForUpload(cropped)
      );
      setField('wallpaperUrl', uploaded.url);
      clearCropSrc();
    } catch (error) {
      toast.error(imageUploadErrorText(t, error, t('wallpaper.error')));
    }
    setUploadingWallpaper(false);
  }

  function changeVipPrivacy(value: number) {
    vipTouchedRef.current = true;
    setVipTouched(true);
    setVipPrivacyDraft(value);
  }

  async function handleSave() {
    if (!dirty || saving) return;
    setSaving(true);
    let ok = true;
    if (settingsDirty) ok = await update(draft);
    if (ok && vipDirty) {
      try {
        await VipService.setPrivacy(vipPrivacyDraft);
      } catch {
        ok = false;
      }
    }
    setSaving(false);
    if (ok) {
      setDraft(useSettingsStore.getState().settings);
      if (vipDirty) {
        setVipPrivacy(vipPrivacyDraft);
        setVipTouched(false);
        vipTouchedRef.current = false;
      }
      toast.success(t('settings.saved'));
    } else {
      toast.error(t('settings.saveError'));
    }
  }

  return (
    <FullScreenOverlay>
      <ScreenHeader title={t('settings.title')} align="center" onBack={onClose}>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || saving}
          className="rounded-full px-3 py-1 text-sm font-semibold text-ola-on-primary transition-opacity disabled:opacity-40"
        >
          {saving ? t('common.loading') : t('settings.save')}
        </button>
      </ScreenHeader>

      <div className="flex-1 space-y-4 overflow-y-auto bg-[#eef0f2] px-4 py-4">
        <SettingsCard
          icon={<SectionIcon src={iconPrivacy} />}
          index={1}
          title={t('settings.privacyTitle')}
        >
          <SettingRow label={t('settings.whoCanMessage')}>
            <Segmented
              value={draft.messagePrivacy}
              onChange={(v) => setField('messagePrivacy', v)}
              options={[
                { value: 'friends', label: t('settings.optFriends') },
                { value: 'all', label: t('settings.optAll') },
              ]}
            />
          </SettingRow>
          <SettingRow label={t('settings.whoCanViewMe')}>
            <Segmented
              value={draft.meVisibility}
              onChange={(v) => setField('meVisibility', v)}
              options={[
                { value: 'friends', label: t('settings.optFriends') },
                { value: 'all', label: t('settings.optAll') },
              ]}
            />
          </SettingRow>
          <SettingRow label={t('settings.whoCanComment')}>
            <Segmented
              value={draft.commentPrivacy}
              onChange={(v) => setField('commentPrivacy', v)}
              options={[
                { value: 'friends', label: t('settings.optFriends') },
                { value: 'all', label: t('settings.optAll') },
              ]}
            />
          </SettingRow>
          <SettingRow label={t('settings.whoCanViewVip')}>
            <Segmented
              value={vipPrivacyKey}
              onChange={(k) => changeVipPrivacy(VIP_PRIVACY_KEYS.indexOf(k))}
              options={VIP_PRIVACY_DISPLAY.map((key) => ({
                value: key,
                label:
                  key === 'privacyPrivate'
                    ? t('settings.vipPrivacyMine')
                    : key === 'privacyPublic'
                    ? t('settings.optAll')
                    : t(`vip.${key}`),
              }))}
            />
          </SettingRow>
          <SettingRow label={t('settings.whoCanViewGiftWall')}>
            <Segmented
              value={String(draft.giftWallPrivacy)}
              onChange={(v) => setField('giftWallPrivacy', Number(v) as GiftWallPrivacy)}
              options={GIFT_WALL_PRIVACY_OPTIONS.map((option) => ({
                value: String(option.value),
                label: t(option.labelKey),
              }))}
            />
          </SettingRow>
          <SettingRow label={t('settings.showBirthday')}>
            <ToggleSwitch
              on={draft.showBirthday}
              onChange={() => setField('showBirthday', !draft.showBirthday)}
            />
          </SettingRow>
          <SettingRow label={t('settings.showInterested')}>
            <ToggleSwitch
              on={draft.showInterested}
              onChange={() => setField('showInterested', !draft.showInterested)}
            />
          </SettingRow>
        </SettingsCard>

        <SettingsCard
          icon={<SectionIcon src={iconNotification} />}
          index={2}
          title={t('settings.notificationTitle')}
        >
          <SettingRow label={t('settings.notifMessage')}>
            <ToggleSwitch
              on={draft.notifMessage}
              onChange={() => setField('notifMessage', !draft.notifMessage)}
            />
          </SettingRow>
          <SettingRow label={t('settings.notifMe')}>
            <ToggleSwitch
              on={draft.notifMe}
              onChange={() => setField('notifMe', !draft.notifMe)}
            />
          </SettingRow>
          <SettingRow label={t('settings.notifMoment')}>
            <ToggleSwitch
              on={draft.notifMoment}
              onChange={() => setField('notifMoment', !draft.notifMoment)}
            />
          </SettingRow>
          <SettingRow label={t('settings.notifSound')}>
            <ToggleSwitch
              on={draft.notifSound}
              onChange={() => setField('notifSound', !draft.notifSound)}
            />
          </SettingRow>
          <SettingRow label={t('settings.soundGame')}>
            <ToggleSwitch
              on={draft.soundGame}
              onChange={() => setField('soundGame', !draft.soundGame)}
            />
          </SettingRow>
          <SettingRow label={t('settings.soundKen')}>
            <ToggleSwitch
              on={draft.soundKen}
              onChange={() => setField('soundKen', !draft.soundKen)}
            />
          </SettingRow>
        </SettingsCard>

        <SettingsCard
          icon={<SectionIcon src={iconAppearance} />}
          index={3}
          title={t('settings.appearanceTitle')}
        >
          <SettingRow label={t('settings.theme')}>
            <ThemeSwatches value={theme} onChange={setTheme} />
          </SettingRow>
          <SettingRow label={t('settings.fontSize')}>
            <Segmented
              value={draft.fontSize}
              onChange={(v) => setField('fontSize', v)}
              options={[
                { value: 'small', label: t('settings.fontSmall') },
                { value: 'medium', label: t('settings.fontMedium') },
                { value: 'large', label: t('settings.fontLarge') },
              ]}
            />
          </SettingRow>
          <SettingRow label={t('settings.wallpaper')}>
            <div className="flex shrink-0 items-center gap-2">
              <input
                ref={wallpaperInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={pickWallpaper}
              />
              {draft.wallpaperUrl !== '' && (
                <>
                  <img
                    src={draft.wallpaperUrl}
                    alt=""
                    className="h-8 w-6 shrink-0 rounded object-cover ring-1 ring-black/10"
                  />
                  <button
                    type="button"
                    aria-label={t('wallpaper.remove')}
                    onClick={() => setField('wallpaperUrl', '')}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/12 text-black/45"
                  >
                    <TrashIcon />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => wallpaperInputRef.current?.click()}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-ola-primary px-3 text-[13px] font-semibold text-ola-primary-ink"
              >
                <ImageIcon />
                {t('settings.upload')}
              </button>
            </div>
          </SettingRow>
        </SettingsCard>

        <button
          type="button"
          onClick={openDownloadGuide}
          className="flex w-full items-center gap-2.5 rounded-2xl bg-white px-4 py-3.5 shadow-sm ring-1 ring-black/5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ola-primary/10 text-ola-primary-ink">
            <AppDownloadIcon />
          </span>
          <span className="min-w-0 flex-1 text-left text-sm font-semibold text-black/80">
            {t('download.settingsRow')}
          </span>
          <span className="shrink-0 text-black/30">
            <ChevronRightIcon />
          </span>
        </button>

        <p className="pt-2 pb-4 text-center text-xs text-black/40">
          {t('settings.appVersion')}
        </p>
      </div>

      {cropSrc != null && (
        <ImageCropOverlay
          src={cropSrc}
          aspect={WALLPAPER_ASPECT}
          busy={uploadingWallpaper}
          onCancel={clearCropSrc}
          onApply={uploadWallpaper}
        />
      )}
    </FullScreenOverlay>
  );
}
