import { useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  FolderCode,
  Loader2,
  LogOut,
  PackageCheck,
  RefreshCw,
  Settings2,
  Upload,
} from 'lucide-react';
import { AnalyzedProject, AndroidConfig, PermissionKey, WorkspaceTab } from './types';
import { analyzeZipFile, createSampleProjectZip, formatBytes } from './lib/zipAnalyzer';
import { buildProjectExportZip, downloadBlob } from './lib/androidGenerator';
import {
  SavedProjectRecord,
  auth,
  deleteSavedProject,
  loadSavedProjects,
  saveProjectConfig,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import { getCopy } from './lib/i18n';
import { DropHero } from './components/DropHero';
import { FilesView } from './components/FilesView';
import { SettingsView } from './components/SettingsView';
import { ExportView } from './components/ExportView';
import { GoogleSignInButton } from './components/GoogleSignInButton';

const DEFAULT_PERMISSIONS: Record<PermissionKey, boolean> = {
  INTERNET: true,
  ACCESS_NETWORK_STATE: true,
  CAMERA: false,
  RECORD_AUDIO: false,
  READ_EXTERNAL_STORAGE: false,
  WRITE_EXTERNAL_STORAGE: false,
  ACCESS_FINE_LOCATION: false,
  ACCESS_COARSE_LOCATION: false,
  VIBRATE: false,
  POST_NOTIFICATIONS: false,
};

function createInitialConfig(project: AnalyzedProject): AndroidConfig {
  return {
    appName: project.detectedName,
    packageId: project.detectedPackageId,
    versionName: project.detectedVersion,
    versionCode: 1,
    minSdk: 23,
    targetSdk: 34,
    orientation: 'portrait',
    themeColor: '#15803d',
    statusBarColor: '#14532d',
    splashBgColor: '#ffffff',
    fullscreen: false,
    enableJavaScript: true,
    enableDomStorage: true,
    enableZoom: false,
    enablePullToRefresh: false,
    enableFileUpload: true,
    allowCleartextHttp: false,
    autoFixPaths: project.absolutePathRefs > 0,
    entryHtml: project.entryHtml,
    permissions: { ...DEFAULT_PERMISSIONS },
    customIconDataUrl: null,
    iconBackground: '#15803d',
  };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>([]);

  const [project, setProject] = useState<AnalyzedProject | null>(null);
  const [config, setConfig] = useState<AndroidConfig | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>('files');
  const [isLoading, setIsLoading] = useState(false);
  const [isHeaderExporting, setIsHeaderExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const headerInputRef = useRef<HTMLInputElement>(null);
  const copy = getCopy('en');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const list = await loadSavedProjects(nextUser.uid);
          setSavedProjects(list);
        } catch {
          setSavedProjects([]);
        }
      } else {
        setSavedProjects([]);
      }
    });
    return unsubscribe;
  }, []);

  const handleSignInGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signedInUser = await signInWithGoogle();
      setUser(signedInUser);
      const list = await loadSavedProjects(signedInUser.uid);
      setSavedProjects(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (!message.includes('popup-closed-by-user') && !message.includes('cancelled-popup-request')) {
        setAuthError('Could not connect to Google. Please allow pop-ups and try again.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setSavedProjects([]);
    } catch {
      setAuthError('Could not sign out right now.');
    }
  };

  const handleDeleteSavedProject = async (projectId: string) => {
    if (!user) return;
    try {
      await deleteSavedProject(user.uid, projectId);
      setSavedProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch {
      setAuthError('Could not remove saved project.');
    }
  };

  const persistCurrentProject = async (proj: AnalyzedProject, cfg: AndroidConfig) => {
    if (!user) return;
    try {
      await saveProjectConfig(user.uid, proj, cfg);
      const updated = await loadSavedProjects(user.uid);
      setSavedProjects(updated);
    } catch {
      // keep export working even if cloud sync fails
    }
  };

  const handleZipFile = async (file: File | Blob, fileName?: string) => {
    const resolvedName = fileName || (file instanceof File ? file.name : 'project.zip');
    if (!resolvedName.toLowerCase().endsWith('.zip') && file.type && !file.type.includes('zip')) {
      setError(copy.errorNotZip);
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const analyzed = await analyzeZipFile(file, resolvedName);
      setProject(analyzed);
      setConfig(createInitialConfig(analyzed));
      setTab(analyzed.htmlFiles.length > 0 ? 'settings' : 'files');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg === 'EMPTY_ZIP' ? copy.errorEmptyZip : copy.errorParseFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const sample = await createSampleProjectZip();
      await handleZipFile(sample.blob, sample.fileName);
    } catch {
      setError(copy.errorParseFailed);
      setIsLoading(false);
    }
  };

  const handleUpdateConfig = (patch: Partial<AndroidConfig>) => {
    setConfig((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleQuickExport = async () => {
    if (!project || !config) return;
    setIsHeaderExporting(true);
    try {
      const { blob, fileName } = await buildProjectExportZip(project, config);
      downloadBlob(blob, fileName);
      void persistCurrentProject(project, config);
      setTab('export');
    } finally {
      setIsHeaderExporting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f8] text-[#111318]">
      <input
        ref={headerInputRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleZipFile(f);
          e.target.value = '';
        }}
      />

      {/* Top Bar — clean 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-[#e2e5e9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8">
          <button
            type="button"
            onClick={() => {
              setProject(null);
              setConfig(null);
              setError(null);
            }}
            className="text-[17px] font-bold tracking-[-0.02em] text-[#111318] whitespace-nowrap shrink-0 cursor-pointer"
          >
            ZipToAPK
          </button>

          {!project ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5a6270]">
              <a
                href="#how-it-works"
                className="hover:text-[#111318] transition-colors whitespace-nowrap shrink-0"
              >
                {copy.navHow}
              </a>
              <a
                href="#supported-code"
                className="hover:text-[#111318] transition-colors whitespace-nowrap shrink-0"
              >
                {copy.navSupported}
              </a>
              <a
                href="#build-options"
                className="hover:text-[#111318] transition-colors whitespace-nowrap shrink-0"
              >
                {copy.navBuild}
              </a>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              {(
                [
                  { id: 'files', label: copy.tabFiles },
                  { id: 'settings', label: copy.tabSettings },
                  { id: 'export', label: copy.tabExport },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === item.id
                      ? 'border-[#15803d] text-[#111318]'
                      : 'border-transparent text-[#5a6270] hover:text-[#111318]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}

          {!project ? (
            <button
              type="button"
              onClick={() => headerInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              {copy.uploadZipBtn}
            </button>
          ) : (
            <button
              type="button"
              disabled={isHeaderExporting}
              onClick={handleQuickExport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isHeaderExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PackageCheck className="h-3.5 w-3.5" />
              )}
              {copy.exportCta}
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!project || !config ? (
          <DropHero
            isLoading={isLoading}
            error={error}
            user={user}
            authReady={authReady}
            authLoading={authLoading}
            authError={authError}
            savedProjects={savedProjects}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onDeleteSavedProject={handleDeleteSavedProject}
            onSelectFile={(f) => handleZipFile(f)}
            onLoadSample={handleLoadSample}
          />
        ) : (
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6 lg:py-8">
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Workspace Sidebar */}
              <aside className="lg:w-[248px] shrink-0 space-y-6">
                <div className="rounded-xl border border-[#e2e5e9] bg-white p-4">
                  <p
                    className="font-mono text-xs font-medium text-[#111318] truncate"
                    title={project.zipFileName}
                  >
                    {project.zipFileName}
                  </p>
                  <p className="mt-1 text-xs text-[#5a6270] tabular-nums">
                    {project.totalFiles} files · {formatBytes(project.zipFileSize)}
                  </p>

                  <button
                    type="button"
                    onClick={() => headerInputRef.current?.click()}
                    className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#d4d8de] bg-[#f6f7f8] px-3 py-2 text-xs font-medium text-[#111318] hover:bg-[#e9ecef] cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#5a6270]" />
                    {copy.replaceZip}
                  </button>
                </div>

                {/* Navigation menu */}
                <nav className="grid grid-cols-3 lg:grid-cols-1 gap-1.5">
                  {(
                    [
                      { id: 'files', label: copy.tabFiles, icon: FolderCode },
                      { id: 'settings', label: copy.tabSettings, icon: Settings2 },
                      { id: 'export', label: copy.tabExport, icon: PackageCheck },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`flex items-center justify-center lg:justify-start gap-2 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#ecfdf3] text-[#14532d] border border-[#bbf7d0]'
                            : 'text-[#4f5664] hover:bg-white border border-transparent'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#15803d]' : ''}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* Google Account Box — single Connect to Google button */}
                <div className="border-t border-[#e2e5e9] pt-4">
                  {user ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={user.displayName || 'Google account'}
                            referrerPolicy="no-referrer"
                            className="h-7 w-7 shrink-0 rounded-full border border-[#d4d8de] object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#15803d] text-xs font-semibold text-white">
                            {(user.displayName || user.email || 'G')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#111318] truncate">
                            {user.displayName || 'Google User'}
                          </p>
                          <p className="text-[11px] text-[#5a6270] truncate">{user.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#d4d8de] bg-white px-3 py-1.5 text-xs font-medium text-[#4f5664] hover:bg-[#f1f3f5] hover:text-[#111318] cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    </div>
                  ) : (
                    <GoogleSignInButton
                      loading={authLoading}
                      label="Connect to Google"
                      onClick={handleSignInGoogle}
                      className="w-full py-2 text-xs"
                    />
                  )}
                </div>
              </aside>

              {/* Main Workspace Panel */}
              <div className="min-w-0 flex-1">
                {tab === 'files' && (
                  <FilesView
                    project={project}
                    config={config}
                    lang="en"
                    onUpdateConfig={handleUpdateConfig}
                  />
                )}
                {tab === 'settings' && (
                  <SettingsView
                    project={project}
                    config={config}
                    lang="en"
                    onUpdateConfig={handleUpdateConfig}
                  />
                )}
                {tab === 'export' && (
                  <ExportView
                    project={project}
                    config={config}
                    lang="en"
                    onProjectExported={() => void persistCurrentProject(project, config)}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#e2e5e9] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 sm:px-8 py-4 text-xs text-[#5a6270]">
          <span>ZipToAPK · Client-side Android packager</span>
          <span>{copy.privacyNote}</span>
        </div>
      </footer>
    </div>
  );
}
