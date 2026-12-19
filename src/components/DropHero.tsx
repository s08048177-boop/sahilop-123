import { useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Cloud,
  Code2,
  FileArchive,
  FolderOpen,
  Laptop,
  Loader2,
  LogOut,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { SavedProjectRecord } from '../lib/firebase';
import { getCopy } from '../lib/i18n';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DropHeroProps {
  isLoading: boolean;
  error: string | null;
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  savedProjects: SavedProjectRecord[];
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onDeleteSavedProject: (projectId: string) => void;
  onSelectFile: (file: File) => void;
  onLoadSample: () => void;
}

export function DropHero({
  isLoading,
  error,
  user,
  authReady,
  authLoading,
  authError,
  savedProjects,
  onSignInGoogle,
  onSignOut,
  onDeleteSavedProject,
  onSelectFile,
  onLoadSample,
}: DropHeroProps) {
  const copy = getCopy('en');
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectFile(files[0]);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-10 lg:py-14">
      {/* Account & privacy bar — single clean Google sign-in option */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#e2e5e9] pb-4">
        <p className="text-xs text-[#5a6270]">{copy.privacyNote}</p>

        <div className="flex items-center gap-3">
          {!authReady ? (
            <div className="h-9 w-36 rounded-lg bg-[#e9ecef] animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Google Account'}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full border border-[#d4d8de] object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#15803d] text-xs font-semibold text-white">
                  {(user.displayName || user.email || 'G')[0].toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-medium text-[#111318] max-w-[180px] truncate">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4d8de] bg-white px-3 py-1.5 text-xs font-medium text-[#4f5664] hover:bg-[#f1f3f5] hover:text-[#111318] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <GoogleSignInButton
              loading={authLoading}
              label="Connect to Google"
              onClick={onSignInGoogle}
            />
          )}
        </div>
      </div>

      {authError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs text-[#991b1b]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        {/* Left: Primary Headline & Upload Dropzone */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <h1
            className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold tracking-[-0.03em] leading-[1.1] text-[#111318]"
            style={{ textWrap: 'balance' }}
          >
            {copy.heroTitle}
          </h1>
          <p className="mt-4 max-w-[60ch] text-[15px] sm:text-base leading-relaxed text-[#4f5664]">
            {copy.heroSubtitle}
          </p>

          {/* Interactive ZIP Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => !isLoading && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={`mt-8 rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2 ${
              isDragging
                ? 'border-[#15803d] bg-[#ecfdf3]'
                : 'border-[#c8ced6] bg-white hover:border-[#15803d] hover:bg-[#fafcfb]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              className="sr-only"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#ecfdf3] text-[#15803d]">
              {isLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <Upload className="h-6 w-6" />
              )}
            </div>
            <p className="mt-4 text-base font-semibold text-[#111318]">
              {isLoading ? copy.parsingLabel : copy.dropTitle}
            </p>
            <p className="mt-1 text-xs sm:text-sm text-[#5a6270]">{copy.dropHint}</p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isLoading}
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#15803d] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderOpen className="h-4 w-4" />
                {copy.chooseFileBtn}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={(e) => {
                  e.stopPropagation();
                  onLoadSample();
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#d4d8de] bg-white px-4 py-2.5 text-sm font-medium text-[#111318] transition-colors hover:bg-[#f1f3f5] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.sampleBtn}
                <ArrowRight className="h-4 w-4 text-[#5a6270]" />
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Honest browser SDK notice */}
          <p className="mt-6 text-xs sm:text-[13px] leading-relaxed text-[#5a6270]">
            <strong className="font-semibold text-[#111318]">{copy.honestNoteTitle}</strong>{' '}
            {copy.honestNoteBody}
          </p>
        </div>

        {/* Right: Clean Conversion Pipeline Schematic */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#e2e5e9] bg-white p-6 sm:p-7">
          <div>
            <p className="text-xs font-medium text-[#5a6270]">Packaging pipeline</p>
            <h2 className="mt-1 text-lg font-semibold text-[#111318]">
              From source ZIP to APK build
            </h2>
          </div>

          <div className="my-8 space-y-5">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e2e5e9] bg-[#f6f7f8] text-[#111318]">
                <FileArchive className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111318]">your-code.zip</p>
                <p className="mt-0.5 font-mono text-xs text-[#5a6270]">
                  index.html · style.css · app.js · assets/
                </p>
              </div>
            </div>

            <div className="ml-5 h-5 w-px bg-[#d4d8de]" aria-hidden="true" />

            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e2e5e9] bg-[#f6f7f8] text-[#15803d]">
                <Code2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111318]">Android Gradle Project</p>
                <p className="mt-0.5 font-mono text-xs text-[#5a6270]">
                  AndroidManifest.xml · MainActivity.java · mipmap-*/
                </p>
              </div>
            </div>

            <div className="ml-5 h-5 w-px bg-[#d4d8de]" aria-hidden="true" />

            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#bbf7d0] bg-[#ecfdf3] text-[#15803d]">
                <Smartphone className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111318]">app-debug.apk</p>
                <p className="mt-0.5 text-xs text-[#5a6270]">
                  Compile via GitHub Actions cloud or Android Studio
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-[#e2e5e9] pt-4 flex items-center justify-between text-xs text-[#5a6270]">
            <span className="font-mono">JDK 17 · Gradle 8.7</span>
            <span>API 21 – 35</span>
          </div>
        </div>
      </div>

      {/* Saved projects section when signed in with Google */}
      {user && savedProjects.length > 0 && (
        <section className="mt-14 border-t border-[#e2e5e9] pt-10">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#111318]">
              Your Saved Android Projects
            </h2>
            <span className="text-xs text-[#5a6270] tabular-nums">
              {savedProjects.length} saved
            </span>
          </div>

          <div className="mt-4 divide-y divide-[#e2e5e9] rounded-xl border border-[#e2e5e9] bg-white">
            {savedProjects.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-8 w-8 shrink-0 rounded-lg"
                    style={{ backgroundColor: item.themeColor }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111318] truncate">{item.appName}</p>
                    <p className="font-mono text-xs text-[#5a6270] truncate tabular-nums">
                      {item.packageId} · v{item.versionName} · {item.totalFiles} files
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs text-[#5a6270]">
                  <span className="font-mono truncate max-w-[180px]">{item.zipFileName}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedProject(item.id)}
                    aria-label={`Delete ${item.appName}`}
                    className="rounded-md p-1.5 text-[#6e7785] hover:bg-[#fef2f2] hover:text-[#dc2626] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* How it works row */}
      <section id="how-it-works" className="mt-16 border-t border-[#e2e5e9] pt-12">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#111318]">
          {copy.sectionHowTitle}
        </h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-[#111318]">{copy.step1Title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5a6270]">{copy.step1Body}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#111318]">{copy.step2Title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5a6270]">{copy.step2Body}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#111318]">{copy.step3Title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5a6270]">{copy.step3Body}</p>
          </div>
        </div>
      </section>

      {/* Supported code & build options */}
      <section
        id="supported-code"
        className="mt-14 border-t border-[#e2e5e9] pt-12 grid grid-cols-1 lg:grid-cols-2 gap-10"
      >
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#111318]">
            {copy.supportedTitle}
          </h2>
          <dl className="mt-6 divide-y divide-[#e2e5e9] border-t border-b border-[#e2e5e9] text-sm">
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <dt className="font-medium text-[#111318]">HTML / CSS / JS</dt>
              <dd className="text-xs text-[#5a6270] text-right">Direct offline WebView APK</dd>
            </div>
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <dt className="font-medium text-[#111318]">React / Vite / Vue (dist/)</dt>
              <dd className="text-xs text-[#5a6270] text-right">Auto path fix + WebView wrap</dd>
            </div>
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <dt className="font-medium text-[#111318]">Android Gradle Project</dt>
              <dd className="text-xs text-[#5a6270] text-right">
                Code preserved + Cloud APK workflow
              </dd>
            </div>
          </dl>
        </div>

        <div id="build-options">
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#111318]">
            {copy.navBuild}
          </h2>
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3.5 rounded-xl border border-[#e2e5e9] bg-white p-4">
              <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-[#15803d]" />
              <div>
                <p className="text-sm font-semibold text-[#111318]">
                  GitHub Actions Cloud Build (Free)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5a6270]">
                  No local SDK needed — upload the exported project to GitHub and download the
                  compiled debug APK artifact in ~2 minutes.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5 rounded-xl border border-[#e2e5e9] bg-white p-4">
              <Laptop className="mt-0.5 h-5 w-5 shrink-0 text-[#111318]" />
              <div>
                <p className="text-sm font-semibold text-[#111318]">
                  Android Studio / Gradle (PC)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5a6270]">
                  Open directly in Android Studio or run the included build-apk.bat / build-apk.sh
                  script locally.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
