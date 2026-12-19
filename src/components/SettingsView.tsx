import { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw } from 'lucide-react';
import {
  AnalyzedProject,
  AndroidConfig,
  IconDensityAsset,
  Language,
  PermissionKey,
  ScreenOrientation,
} from '../types';
import { isValidPackageId } from '../lib/zipAnalyzer';
import { generateAndroidIcons } from '../lib/iconGenerator';
import { PERMISSION_LABELS, getCopy } from '../lib/i18n';
import { PhonePreview } from './PhonePreview';

interface SettingsViewProps {
  project: AnalyzedProject;
  config: AndroidConfig;
  lang: Language;
  onUpdateConfig: (patch: Partial<AndroidConfig>) => void;
}

const PERMISSION_ORDER: PermissionKey[] = [
  'INTERNET',
  'ACCESS_NETWORK_STATE',
  'CAMERA',
  'RECORD_AUDIO',
  'READ_EXTERNAL_STORAGE',
  'WRITE_EXTERNAL_STORAGE',
  'ACCESS_FINE_LOCATION',
  'ACCESS_COARSE_LOCATION',
  'VIBRATE',
  'POST_NOTIFICATIONS',
];

export function SettingsView({ project, config, lang, onUpdateConfig }: SettingsViewProps) {
  const copy = getCopy(lang);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const [iconAssets, setIconAssets] = useState<IconDensityAsset[]>([]);
  const pkgValid = isValidPackageId(config.packageId);

  useEffect(() => {
    let active = true;
    generateAndroidIcons(config.appName, config.iconBackground, config.customIconDataUrl).then(
      (assets) => {
        if (active) setIconAssets(assets);
      }
    );
    return () => {
      active = false;
    };
  }, [config.appName, config.iconBackground, config.customIconDataUrl]);

  const handleIconUpload = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateConfig({ customIconDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const togglePermission = (key: PermissionKey) => {
    onUpdateConfig({
      permissions: {
        ...config.permissions,
        [key]: !config.permissions[key],
      },
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      {/* Left: Configuration Forms */}
      <div className="xl:col-span-7 space-y-8">
        <div>
          <h2 className="text-lg font-semibold text-[#111318]">{copy.settingsTitle}</h2>
          <p className="mt-1 text-sm text-[#5a6270]">{copy.settingsSubtitle}</p>
        </div>

        {/* App Identity */}
        <section className="rounded-xl border border-[#e2e5e9] bg-white p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#111318]">{copy.appIdentity}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">{copy.appNameLabel}</span>
              <input
                type="text"
                value={config.appName}
                onChange={(e) => onUpdateConfig({ appName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#d4d8de] px-3 py-2 text-sm text-[#111318] focus:border-[#15803d] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">
                {copy.packageIdLabel}
              </span>
              <input
                type="text"
                value={config.packageId}
                onChange={(e) => onUpdateConfig({ packageId: e.target.value.trim().toLowerCase() })}
                className={`mt-1.5 w-full rounded-lg border px-3 py-2 font-mono text-xs text-[#111318] focus:outline-none ${
                  pkgValid
                    ? 'border-[#d4d8de] focus:border-[#15803d]'
                    : 'border-[#dc2626] bg-[#fef2f2]'
                }`}
              />
              {!pkgValid && (
                <span className="mt-1 block text-[11px] text-[#b91c1c]">{copy.packageInvalid}</span>
              )}
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">
                {copy.versionNameLabel}
              </span>
              <input
                type="text"
                value={config.versionName}
                onChange={(e) => onUpdateConfig({ versionName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#d4d8de] px-3 py-2 font-mono text-xs text-[#111318] tabular-nums focus:border-[#15803d] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">
                {copy.versionCodeLabel}
              </span>
              <input
                type="number"
                min={1}
                value={config.versionCode}
                onChange={(e) =>
                  onUpdateConfig({ versionCode: Math.max(1, Number(e.target.value) || 1) })
                }
                className="mt-1.5 w-full rounded-lg border border-[#d4d8de] px-3 py-2 font-mono text-xs text-[#111318] tabular-nums focus:border-[#15803d] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">{copy.minSdkLabel}</span>
              <select
                value={config.minSdk}
                onChange={(e) => onUpdateConfig({ minSdk: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border border-[#d4d8de] bg-white px-3 py-2 text-sm text-[#111318] focus:border-[#15803d] focus:outline-none"
              >
                <option value={21}>API 21 (Android 5.0+)</option>
                <option value={23}>API 23 (Android 6.0+)</option>
                <option value={24}>API 24 (Android 7.0+)</option>
                <option value={26}>API 26 (Android 8.0+)</option>
                <option value={28}>API 28 (Android 9.0+)</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">{copy.targetSdkLabel}</span>
              <select
                value={config.targetSdk}
                onChange={(e) => onUpdateConfig({ targetSdk: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border border-[#d4d8de] bg-white px-3 py-2 text-sm text-[#111318] focus:border-[#15803d] focus:outline-none"
              >
                <option value={33}>API 33 (Android 13)</option>
                <option value={34}>API 34 (Android 14)</option>
                <option value={35}>API 35 (Android 15)</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">
                {copy.orientationLabel}
              </span>
              <select
                value={config.orientation}
                onChange={(e) =>
                  onUpdateConfig({ orientation: e.target.value as ScreenOrientation })
                }
                className="mt-1.5 w-full rounded-lg border border-[#d4d8de] bg-white px-3 py-2 text-sm text-[#111318] focus:border-[#15803d] focus:outline-none"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
                <option value="unspecified">Auto Rotate</option>
              </select>
            </label>

            {project.htmlFiles.length > 0 && (
              <label className="block">
                <span className="block text-xs font-medium text-[#4f5664]">
                  {copy.entryHtmlLabel}
                </span>
                <select
                  value={config.entryHtml}
                  onChange={(e) => onUpdateConfig({ entryHtml: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-[#d4d8de] bg-white px-3 py-2 font-mono text-xs text-[#111318] focus:border-[#15803d] focus:outline-none"
                >
                  {project.htmlFiles.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </section>

        {/* Launcher Icon */}
        <section className="rounded-xl border border-[#e2e5e9] bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#111318]">{copy.iconTitle}</h3>
            <p className="mt-1 text-xs text-[#5a6270]">{copy.iconDesc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={iconInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="sr-only"
              onChange={(e) => {
                handleIconUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => iconInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d4d8de] bg-white px-4 py-2 text-xs font-medium text-[#111318] hover:bg-[#f6f7f8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImagePlus className="h-4 w-4 text-[#15803d]" />
              {copy.uploadIconBtn}
            </button>
            {config.customIconDataUrl && (
              <button
                type="button"
                onClick={() => onUpdateConfig({ customIconDataUrl: null })}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#5a6270] hover:text-[#111318] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {copy.resetIconBtn}
              </button>
            )}
          </div>

          {/* All 5 Android mipmap density previews */}
          <div className="flex flex-wrap items-end gap-5 border-t border-[#f1f3f5] pt-4">
            {iconAssets.map((asset) => (
              <div key={asset.folder} className="flex flex-col items-center gap-1.5">
                <img
                  src={asset.previewUrl}
                  alt={asset.folder}
                  className="rounded-lg shadow-sm"
                  style={{ width: Math.max(32, Math.round(asset.size * 0.36)), height: Math.max(32, Math.round(asset.size * 0.36)) }}
                />
                <span className="font-mono text-[10px] text-[#5a6270] tabular-nums">
                  {asset.folder.replace('mipmap-', '')} · {asset.size}px
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Colors */}
        <section className="rounded-xl border border-[#e2e5e9] bg-white p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#111318]">{copy.appearanceTitle}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">
                {copy.themeColorLabel}
              </span>
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#d4d8de] px-2.5 py-1.5">
                <input
                  type="color"
                  value={config.themeColor}
                  onChange={(e) =>
                    onUpdateConfig({ themeColor: e.target.value, iconBackground: e.target.value })
                  }
                  className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-[#111318] uppercase">
                  {config.themeColor}
                </span>
              </div>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">
                {copy.statusBarColorLabel}
              </span>
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#d4d8de] px-2.5 py-1.5">
                <input
                  type="color"
                  value={config.statusBarColor}
                  onChange={(e) => onUpdateConfig({ statusBarColor: e.target.value })}
                  className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-[#111318] uppercase">
                  {config.statusBarColor}
                </span>
              </div>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4f5664]">{copy.splashBgLabel}</span>
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#d4d8de] px-2.5 py-1.5">
                <input
                  type="color"
                  value={config.splashBgColor}
                  onChange={(e) => onUpdateConfig({ splashBgColor: e.target.value })}
                  className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-[#111318] uppercase">
                  {config.splashBgColor}
                </span>
              </div>
            </label>
          </div>
        </section>

        {/* WebView Options */}
        {project.projectKind !== 'android-gradle' && (
          <section className="rounded-xl border border-[#e2e5e9] bg-white p-5 sm:p-6">
            <h3 className="text-sm font-semibold text-[#111318]">{copy.webviewOptionsTitle}</h3>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'fullscreen' as const, label: copy.optFullscreen },
                { key: 'enableJavaScript' as const, label: copy.optJs },
                { key: 'enableDomStorage' as const, label: copy.optDomStorage },
                { key: 'enableFileUpload' as const, label: copy.optFileUpload },
                { key: 'enablePullToRefresh' as const, label: copy.optPullRefresh },
                { key: 'enableZoom' as const, label: copy.optZoom },
                { key: 'allowCleartextHttp' as const, label: copy.optCleartext },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-start gap-2.5 text-xs text-[#111318] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={config[opt.key]}
                    onChange={(e) => onUpdateConfig({ [opt.key]: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-[#cfd5dd] accent-[#15803d]"
                  />
                  <span className="leading-snug">{opt.label}</span>
                </label>
              ))}
            </div>
          </section>
        )}

        {/* Android Permissions */}
        <section className="rounded-xl border border-[#e2e5e9] bg-white p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-[#111318]">{copy.permissionsTitle}</h3>
          <div className="mt-4 divide-y divide-[#f1f3f5]">
            {PERMISSION_ORDER.map((perm) => {
              const info = PERMISSION_LABELS[perm];
              return (
                <label
                  key={perm}
                  className="flex items-start justify-between gap-4 py-2.5 cursor-pointer"
                >
                  <span className="min-w-0">
                    <span className="block font-mono text-xs font-medium text-[#111318]">
                      {info.name}
                    </span>
                    <span className="block text-[11px] text-[#5a6270]">
                      {lang === 'hi' ? info.descHi : info.descEn}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={config.permissions[perm]}
                    onChange={() => togglePermission(perm)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-[#cfd5dd] accent-[#15803d]"
                  />
                </label>
              );
            })}
          </div>
        </section>
      </div>

      {/* Right: Sticky Live Android Phone Preview */}
      <div className="xl:col-span-5 xl:sticky xl:top-20">
        <PhonePreview project={project} config={config} lang={lang} />
      </div>
    </div>
  );
}
