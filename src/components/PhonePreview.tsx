import { useEffect, useMemo, useState } from 'react';
import { Battery, RefreshCw, Signal, Smartphone, Wifi } from 'lucide-react';
import { AnalyzedProject, AndroidConfig, Language } from '../types';
import { buildSelfContainedPreviewHtml } from '../lib/androidGenerator';
import { generateSingleIconDataUrl } from '../lib/iconGenerator';
import { getCopy } from '../lib/i18n';

interface PhonePreviewProps {
  project: AnalyzedProject;
  config: AndroidConfig;
  lang: Language;
}

type PreviewMode = 'app' | 'splash' | 'home';

function isDarkColor(hex: string): boolean {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : '15803d';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 < 150;
}

export function PhonePreview({ project, config, lang }: PhonePreviewProps) {
  const copy = getCopy(lang);
  const [mode, setMode] = useState<PreviewMode>(config.entryHtml ? 'app' : 'splash');
  const [reloadKey, setReloadKey] = useState(0);
  const [iconPreview, setIconPreview] = useState<string>('');

  const entryHtml = config.entryHtml || project.entryHtml;
  const previewDoc = useMemo(() => {
    if (!entryHtml) return null;
    if (project.projectKind === 'web-framework-src') return null;
    return buildSelfContainedPreviewHtml(project, entryHtml);
  }, [project, entryHtml]);

  useEffect(() => {
    let active = true;
    generateSingleIconDataUrl(config.appName, config.iconBackground, config.customIconDataUrl, 192).then(
      (url) => {
        if (active) setIconPreview(url);
      }
    );
    return () => {
      active = false;
    };
  }, [config.appName, config.iconBackground, config.customIconDataUrl]);

  const statusBarTextLight = isDarkColor(config.statusBarColor);
  const splashTextLight = isDarkColor(config.splashBgColor);

  return (
    <div className="rounded-xl border border-[#e2e5e9] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#111318]">{copy.previewTitle}</h3>
        <div className="flex items-center gap-1 rounded-lg bg-[#f1f3f5] p-0.5">
          {(['app', 'splash', 'home'] as PreviewMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === m
                  ? 'bg-white text-[#111318] shadow-sm'
                  : 'text-[#5a6270] hover:text-[#111318]'
              }`}
            >
              {m === 'app' ? copy.previewApp : m === 'splash' ? copy.previewSplash : copy.previewHome}
            </button>
          ))}
        </div>
      </div>

      {/* Android Device Frame */}
      <div className="mt-5 flex justify-center">
        <div className="w-[292px] rounded-[34px] border-[7px] border-[#181b20] bg-[#181b20] shadow-[0_18px_40px_-20px_rgba(17,19,24,0.35)] overflow-hidden">
          <div
            className="relative flex flex-col overflow-hidden rounded-[26px]"
            style={{ height: '540px', backgroundColor: config.splashBgColor || '#ffffff' }}
          >
            {/* Status bar */}
            {!config.fullscreen && (
              <div
                className="flex h-7 shrink-0 items-center justify-between px-5 text-[11px] font-medium tabular-nums transition-colors"
                style={{
                  backgroundColor: config.statusBarColor,
                  color: statusBarTextLight ? '#ffffff' : '#111318',
                }}
              >
                <span>9:41</span>
                <div className="h-3.5 w-3.5 rounded-full bg-black/80" aria-hidden="true" />
                <div className="flex items-center gap-1">
                  <Signal className="h-3 w-3" />
                  <Wifi className="h-3 w-3" />
                  <Battery className="h-3.5 w-3.5" />
                </div>
              </div>
            )}

            {/* Screen Body */}
            <div className="relative flex-1 min-h-0 overflow-hidden">
              {mode === 'app' && previewDoc ? (
                <iframe
                  key={`${entryHtml}-${reloadKey}`}
                  title={config.appName || 'App Preview'}
                  srcDoc={previewDoc}
                  sandbox="allow-scripts allow-forms allow-modals"
                  className="h-full w-full border-0 bg-white"
                />
              ) : mode === 'app' ? (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center bg-[#f6f7f8]">
                  <Smartphone className="h-8 w-8 text-[#8a93a2]" />
                  <p className="mt-3 text-xs leading-relaxed text-[#4f5664]">
                    {project.projectKind === 'web-framework-src'
                      ? copy.previewFrameworkWarn
                      : copy.previewNoHtml}
                  </p>
                </div>
              ) : mode === 'splash' ? (
                <div
                  className="flex h-full flex-col items-center justify-center p-6 text-center"
                  style={{ backgroundColor: config.splashBgColor || '#ffffff' }}
                >
                  {iconPreview && (
                    <img
                      src={iconPreview}
                      alt={config.appName}
                      className="h-20 w-20 rounded-[18px] shadow-md"
                    />
                  )}
                  <p
                    className="mt-4 text-lg font-semibold tracking-tight"
                    style={{ color: splashTextLight ? '#ffffff' : '#111318' }}
                  >
                    {config.appName || 'My App'}
                  </p>
                  <p
                    className="mt-1 font-mono text-[11px]"
                    style={{
                      color: splashTextLight ? 'rgba(255,255,255,0.72)' : '#5a6270',
                    }}
                  >
                    v{config.versionName || '1.0.0'}
                  </p>
                </div>
              ) : (
                /* Simulated Android launcher home screen */
                <div
                  className="flex h-full flex-col justify-between p-6"
                  style={{
                    background: 'linear-gradient(160deg, #1f2937 0%, #0f172a 55%, #111827 100%)',
                  }}
                >
                  <div className="pt-8 text-center text-white">
                    <p className="text-4xl font-light tabular-nums tracking-tight">9:41</p>
                    <p className="mt-1 text-xs text-white/70">Fri, Dec 18</p>
                  </div>

                  <div className="grid grid-cols-4 gap-3 pb-10">
                    {['Notes', 'Clock', 'Files'].map((label) => (
                      <div key={label} className="flex flex-col items-center gap-1.5 opacity-60">
                        <div className="h-11 w-11 rounded-[12px] bg-white/15" />
                        <span className="text-[10px] text-white/80 truncate w-full text-center">
                          {label}
                        </span>
                      </div>
                    ))}
                    <div className="flex flex-col items-center gap-1.5">
                      {iconPreview ? (
                        <img
                          src={iconPreview}
                          alt={config.appName}
                          className="h-11 w-11 rounded-[12px] shadow-lg ring-2 ring-white/40"
                        />
                      ) : (
                        <div
                          className="h-11 w-11 rounded-[12px]"
                          style={{ backgroundColor: config.iconBackground }}
                        />
                      )}
                      <span className="text-[10px] font-medium text-white truncate w-full text-center">
                        {config.appName || 'App'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Android gesture bar */}
            <div
              className="flex h-4 shrink-0 items-center justify-center"
              style={{
                backgroundColor: mode === 'home' ? '#0f172a' : config.splashBgColor || '#ffffff',
              }}
            >
              <div
                className={`h-1 w-24 rounded-full ${
                  mode === 'home' || splashTextLight ? 'bg-white/40' : 'bg-black/25'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-[#5a6270]">
        <span className="font-mono truncate max-w-[190px]">{config.packageId}</span>
        {mode === 'app' && previewDoc && (
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex items-center gap-1 text-[#111318] font-medium hover:text-[#15803d] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {copy.previewReload}
          </button>
        )}
      </div>
    </div>
  );
}
