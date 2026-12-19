import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Image as ImageIcon,
  Loader2,
  PackageCheck,
} from 'lucide-react';
import { AnalyzedProject, AndroidConfig, Language } from '../types';
import {
  buildIconsOnlyZip,
  buildProjectExportZip,
  downloadBlob,
  downloadTextFile,
  generateAndroidArtifacts,
} from '../lib/androidGenerator';
import { generateAndroidIcons } from '../lib/iconGenerator';
import { getCopy } from '../lib/i18n';

interface ExportViewProps {
  project: AnalyzedProject;
  config: AndroidConfig;
  lang: Language;
  onProjectExported?: () => void;
}

type InspectTab = 'workflow' | 'manifest' | 'activity' | 'gradle' | 'readme';
type GuideTab = 'cloud' | 'local' | 'install';

export function ExportView({ project, config, lang, onProjectExported }: ExportViewProps) {
  const copy = getCopy(lang);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [inspectTab, setInspectTab] = useState<InspectTab>('workflow');
  const [guideTab, setGuideTab] = useState<GuideTab>('cloud');
  const [copied, setCopied] = useState(false);

  const artifacts = useMemo(() => generateAndroidArtifacts(project, config), [project, config]);

  const activeSnippet = useMemo(() => {
    switch (inspectTab) {
      case 'workflow':
        return { name: '.github/workflows/build-apk.yml', content: artifacts.githubWorkflowYml };
      case 'manifest':
        return { name: 'app/src/main/AndroidManifest.xml', content: artifacts.manifestXml };
      case 'activity':
        return { name: 'MainActivity.java', content: artifacts.mainActivityJava };
      case 'gradle':
        return { name: 'app/build.gradle', content: artifacts.appBuildGradle };
      case 'readme':
        return { name: 'README_APK_BUILD.md', content: artifacts.readmeMd };
    }
  }, [inspectTab, artifacts]);

  const handleFullExport = async () => {
    setIsExporting(true);
    setExportSuccess(null);
    try {
      const { blob, fileName } = await buildProjectExportZip(project, config);
      downloadBlob(blob, fileName);
      setExportSuccess(fileName);
      onProjectExported?.();
    } finally {
      setIsExporting(false);
    }
  };

  const handleIconsDownload = async () => {
    const icons = await generateAndroidIcons(
      config.appName,
      config.iconBackground,
      config.customIconDataUrl
    );
    const blob = await buildIconsOnlyZip(icons, config.appName);
    downloadBlob(blob, 'android-mipmap-icons.zip');
  };

  const handleCopySnippet = () => {
    navigator.clipboard?.writeText(activeSnippet.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-[#111318]">{copy.exportTitle}</h2>
        <p className="mt-1 text-sm text-[#5a6270]">{copy.exportSubtitle}</p>
      </div>

      {/* Primary Download Card */}
      <section className="rounded-xl border border-[#e2e5e9] bg-white p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <h3 className="text-base font-semibold text-[#111318]">{copy.primaryDownloadTitle}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5a6270]">
              {copy.primaryDownloadDesc}
            </p>
            <p className="mt-3 text-xs text-[#4f5664]">
              {project.projectKind === 'android-gradle'
                ? copy.nativePatchBanner
                : copy.webWrapBanner}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#5a6270] tabular-nums">
              <span>{config.packageId}</span>
              <span aria-hidden="true">·</span>
              <span>v{config.versionName}</span>
              <span aria-hidden="true">·</span>
              <span>API {config.minSdk}–{config.targetSdk}</span>
              <span aria-hidden="true">·</span>
              <span>{project.totalFiles} files bundled</span>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleFullExport}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#15803d] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {copy.buildingZip}
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                {copy.downloadProjectBtn}
              </>
            )}
          </button>
        </div>

        {exportSuccess && (
          <div className="mt-5 flex items-center gap-2.5 rounded-lg border border-[#bbf7d0] bg-[#ecfdf3] px-4 py-3 text-xs font-medium text-[#14532d]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803d]" />
            <span>
              {copy.downloadDone} <span className="font-mono">({exportSuccess})</span>
            </span>
          </div>
        )}
      </section>

      {/* Step-by-step Build Guide */}
      <section className="rounded-xl border border-[#e2e5e9] bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e2e5e9] pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#111318]">{copy.guideTitle}</h3>
            <p className="mt-0.5 text-xs text-[#5a6270]">{copy.buildTimeEstimate}</p>
          </div>
          <div className="inline-flex items-center rounded-lg bg-[#f1f3f5] p-1 self-start">
            {(
              [
                { id: 'cloud', label: copy.guideMethod1 },
                { id: 'local', label: copy.guideMethod2 },
                { id: 'install', label: copy.guideMethod3 },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGuideTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  guideTab === tab.id
                    ? 'bg-white text-[#111318] shadow-sm'
                    : 'text-[#5a6270] hover:text-[#111318]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          {guideTab === 'cloud' && (
            <ol className="space-y-3 text-sm text-[#323842] list-decimal list-inside leading-relaxed">
              {lang === 'hi' ? (
                <>
                  <li>
                    Upar se <strong>Full Android Project ZIP</strong> download karein aur phone ya
                    PC me unzip karein.
                  </li>
                  <li>
                    <strong>github.com</strong> par login karein aur ek <strong>New Repository</strong>{' '}
                    banayein (Public ya Private).
                  </li>
                  <li>
                    Extracted folder ki saari files aur{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      .github/workflows/build-apk.yml
                    </code>{' '}
                    us repo me upload / push karein.
                  </li>
                  <li>
                    Repo ke <strong>Actions</strong> tab me jayein →{' '}
                    <strong>Build Android APK</strong> → <strong>Run workflow</strong> click karein.
                  </li>
                  <li>
                    ~2–3 minute me build green hone par <strong>Artifacts</strong> se debug APK zip
                    download karein aur unzip karke <strong>app-debug.apk</strong> mobile me install
                    karein!
                  </li>
                </>
              ) : (
                <>
                  <li>
                    Download the <strong>Android Project ZIP</strong> above and extract it locally.
                  </li>
                  <li>
                    Create a new repository on <strong>github.com</strong> (public or private).
                  </li>
                  <li>
                    Push or upload all extracted files, making sure{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      .github/workflows/build-apk.yml
                    </code>{' '}
                    is included.
                  </li>
                  <li>
                    Open the <strong>Actions</strong> tab → <strong>Build Android APK</strong> →{' '}
                    <strong>Run workflow</strong> (or push to <code className="font-mono text-xs">main</code>).
                  </li>
                  <li>
                    After ~2–3 minutes, download the compiled artifact zip and extract{' '}
                    <code className="font-mono text-xs">app-debug.apk</code>.
                  </li>
                </>
              )}
            </ol>
          )}

          {guideTab === 'local' && (
            <ol className="space-y-3 text-sm text-[#323842] list-decimal list-inside leading-relaxed">
              {lang === 'hi' ? (
                <>
                  <li>Downloaded project ZIP ko extract karein.</li>
                  <li>
                    <strong>Android Studio</strong> me <strong>Open</strong> select karke extracted
                    folder kholein.
                  </li>
                  <li>
                    Gradle sync poora hone ke baad top menu me{' '}
                    <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong> par click
                    karein.
                  </li>
                  <li>
                    Ya terminal me run karein:{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      build-apk.bat
                    </code>{' '}
                    (Windows) ya{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      ./build-apk.sh
                    </code>{' '}
                    (Mac/Linux).
                  </li>
                </>
              ) : (
                <>
                  <li>Extract the downloaded Android project ZIP archive.</li>
                  <li>
                    Open the folder in <strong>Android Studio</strong> and wait for Gradle sync to
                    finish.
                  </li>
                  <li>
                    Navigate to <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong>.
                  </li>
                  <li>
                    Or run{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      build-apk.bat
                    </code>{' '}
                    on Windows /{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      ./build-apk.sh
                    </code>{' '}
                    on macOS &amp; Linux.
                  </li>
                </>
              )}
            </ol>
          )}

          {guideTab === 'install' && (
            <ol className="space-y-3 text-sm text-[#323842] list-decimal list-inside leading-relaxed">
              {lang === 'hi' ? (
                <>
                  <li>
                    Compiled{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      app-debug.apk
                    </code>{' '}
                    file apne Android phone me open karein.
                  </li>
                  <li>
                    Agar Android poochhe to <strong>Settings → Allow from this source</strong> ON
                    karein.
                  </li>
                  <li>
                    <strong>Install</strong> button par tap karein aur app home screen se open
                    karein.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    Download or transfer{' '}
                    <code className="font-mono text-xs bg-[#f1f3f5] px-1.5 py-0.5 rounded">
                      app-debug.apk
                    </code>{' '}
                    to your Android device.
                  </li>
                  <li>
                    Tap the APK file and enable <strong>Allow from this source</strong> if prompted.
                  </li>
                  <li>Tap <strong>Install</strong> and launch your app from the home screen.</li>
                </>
              )}
            </ol>
          )}
        </div>
      </section>

      {/* Individual Downloads */}
      <section>
        <h3 className="text-sm font-semibold text-[#111318]">{copy.individualFilesTitle}</h3>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(artifacts.manifestXml, 'AndroidManifest.xml', 'application/xml')
            }
            className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e5e9] bg-white px-4 py-3 text-left text-xs font-medium text-[#111318] hover:border-[#15803d] cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <FileCode2 className="h-4 w-4 shrink-0 text-[#5a6270]" />
              <span className="truncate font-mono">AndroidManifest.xml</span>
            </span>
            <Download className="h-3.5 w-3.5 shrink-0 text-[#5a6270]" />
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(artifacts.mainActivityJava, 'MainActivity.java', 'text/plain')
            }
            className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e5e9] bg-white px-4 py-3 text-left text-xs font-medium text-[#111318] hover:border-[#15803d] cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <FileCode2 className="h-4 w-4 shrink-0 text-[#5a6270]" />
              <span className="truncate font-mono">MainActivity.java</span>
            </span>
            <Download className="h-3.5 w-3.5 shrink-0 text-[#5a6270]" />
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(artifacts.githubWorkflowYml, 'build-apk.yml', 'text/yaml')
            }
            className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e5e9] bg-white px-4 py-3 text-left text-xs font-medium text-[#111318] hover:border-[#15803d] cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <PackageCheck className="h-4 w-4 shrink-0 text-[#15803d]" />
              <span className="truncate font-mono">build-apk.yml</span>
            </span>
            <Download className="h-3.5 w-3.5 shrink-0 text-[#5a6270]" />
          </button>

          <button
            type="button"
            onClick={handleIconsDownload}
            className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e5e9] bg-white px-4 py-3 text-left text-xs font-medium text-[#111318] hover:border-[#15803d] cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <ImageIcon className="h-4 w-4 shrink-0 text-[#5a6270]" />
              <span className="truncate font-mono">android-icons.zip</span>
            </span>
            <Download className="h-3.5 w-3.5 shrink-0 text-[#5a6270]" />
          </button>
        </div>
      </section>

      {/* Inspect Generated Files */}
      <section className="rounded-xl border border-[#e2e5e9] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e5e9] bg-[#fafbfc] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'workflow', label: 'build-apk.yml' },
                { id: 'manifest', label: 'AndroidManifest.xml' },
                { id: 'activity', label: 'MainActivity.java' },
                { id: 'gradle', label: 'app/build.gradle' },
                { id: 'readme', label: 'README.md' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectTab(t.id)}
                className={`px-2.5 py-1 rounded-md font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inspectTab === t.id
                    ? 'bg-white text-[#111318] shadow-sm border border-[#e2e5e9]'
                    : 'text-[#5a6270] hover:text-[#111318]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopySnippet}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d4d8de] bg-white px-2.5 py-1 text-xs font-medium text-[#111318] hover:bg-[#f1f3f5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803d]" />
                {copy.copied}
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#5a6270]" />
                {copy.copyCode}
              </>
            )}
          </button>
        </div>

        <pre className="code-scroll max-h-[380px] overflow-auto p-4 font-mono text-[12px] leading-[1.6] text-[#1f2937] bg-[#fbfcfd] whitespace-pre">
          {activeSnippet.content}
        </pre>
      </section>
    </div>
  );
}
