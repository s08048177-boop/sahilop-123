import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  FileImage,
  FileText,
  Search,
  XCircle,
} from 'lucide-react';
import { AnalyzedProject, AndroidConfig, Language } from '../types';
import { formatBytes } from '../lib/zipAnalyzer';
import { PROJECT_KIND_LABELS, getCopy } from '../lib/i18n';

interface FilesViewProps {
  project: AnalyzedProject;
  config: AndroidConfig;
  lang: Language;
  onUpdateConfig: (patch: Partial<AndroidConfig>) => void;
}

export function FilesView({ project, config, lang, onUpdateConfig }: FilesViewProps) {
  const copy = getCopy(lang);
  const [search, setSearch] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    project.entryHtml || project.entries[0]?.path || ''
  );
  const [copied, setCopied] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return project.entries;
    return project.entries.filter((e) => e.path.toLowerCase().includes(q));
  }, [project.entries, search]);

  const activeEntry = useMemo(
    () => project.entries.find((e) => e.path === selectedPath) || filteredEntries[0] || null,
    [project.entries, selectedPath, filteredEntries]
  );

  const handleCopy = () => {
    if (!activeEntry?.contentText) return;
    navigator.clipboard?.writeText(activeEntry.contentText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-8">
      {/* Unboxed Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-[#e2e5e9] pb-6">
        <div>
          <p className="text-xs text-[#5a6270]">{copy.filesCount}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-[#111318] tabular-nums">
            {project.totalFiles}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5a6270]">{copy.totalSize}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-[#111318] tabular-nums">
            {formatBytes(project.totalUncompressedSize)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5a6270]">{copy.linesCount}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-[#111318] tabular-nums">
            {project.totalLines.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5a6270]">{copy.projectType}</p>
          <p className="mt-1.5 text-sm font-semibold text-[#111318] leading-snug">
            {PROJECT_KIND_LABELS[project.projectKind][lang]}
          </p>
        </div>
      </div>

      {/* Preflight Compatibility Check */}
      <div>
        <h2 className="text-base font-semibold text-[#111318]">{copy.preflightTitle}</h2>
        <div className="mt-3 divide-y divide-[#e2e5e9] rounded-xl border border-[#e2e5e9] bg-white">
          {project.preflightIssues.map((issue) => (
            <div key={issue.id} className="flex items-start gap-3 px-4 py-3.5">
              {issue.severity === 'ready' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />
              ) : issue.severity === 'warning' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#111318]">
                  {lang === 'hi' ? issue.titleHi : issue.titleEn}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#5a6270]">
                  {lang === 'hi' ? issue.detailHi : issue.detailEn}
                </p>
                {issue.fixable && (
                  <label className="mt-2.5 inline-flex items-center gap-2 text-xs font-medium text-[#111318] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.autoFixPaths}
                      onChange={(e) => onUpdateConfig({ autoFixPaths: e.target.checked })}
                      className="h-4 w-4 rounded border-[#cfd5dd] accent-[#15803d]"
                    />
                    {copy.autoFixLabel}
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* File Tree + Code Viewer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 rounded-xl border border-[#e2e5e9] bg-white overflow-hidden">
        {/* Left: File list */}
        <div className="xl:col-span-4 border-b xl:border-b-0 xl:border-r border-[#e2e5e9] flex flex-col max-h-[520px]">
          <div className="p-3 border-b border-[#e2e5e9]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8a93a2]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchFiles}
                className="w-full rounded-lg border border-[#d4d8de] bg-[#f6f7f8] py-1.5 pl-9 pr-3 text-xs text-[#111318] placeholder:text-[#7c8594] focus:border-[#15803d] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="code-scroll flex-1 overflow-y-auto divide-y divide-[#f1f3f5]">
            {filteredEntries.map((entry) => {
              const isActive = activeEntry?.path === entry.path;
              const isImg = entry.mimeType.startsWith('image/');
              return (
                <button
                  key={entry.path}
                  type="button"
                  onClick={() => setSelectedPath(entry.path)}
                  className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    isActive ? 'bg-[#ecfdf3] text-[#14532d]' : 'hover:bg-[#f6f7f8] text-[#111318]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {isImg ? (
                      <FileImage className="h-3.5 w-3.5 shrink-0 text-[#6e7785]" />
                    ) : entry.isBinary ? (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#6e7785]" />
                    ) : (
                      <FileCode2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? 'text-[#15803d]' : 'text-[#6e7785]'
                        }`}
                      />
                    )}
                    <span className="truncate font-mono text-xs">{entry.path}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-[#6e7785] tabular-nums">
                    {formatBytes(entry.size)}
                  </span>
                </button>
              );
            })}
            {filteredEntries.length === 0 && (
              <p className="p-6 text-center text-xs text-[#6e7785]">No matching files.</p>
            )}
          </div>
        </div>

        {/* Right: Code Viewer */}
        <div className="xl:col-span-8 flex flex-col max-h-[520px] min-h-[340px]">
          {activeEntry ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-[#e2e5e9] bg-[#fafbfc] px-4 py-2.5">
                <div className="min-w-0 flex items-center gap-2 text-xs text-[#5a6270]">
                  <span className="font-mono font-medium text-[#111318] truncate">
                    {activeEntry.path}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums shrink-0">{formatBytes(activeEntry.size)}</span>
                  {!activeEntry.isBinary && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums shrink-0">{activeEntry.lineCount} lines</span>
                    </>
                  )}
                </div>
                {!activeEntry.isBinary && activeEntry.contentText !== undefined && (
                  <button
                    type="button"
                    onClick={handleCopy}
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
                )}
              </div>

              <div className="code-scroll flex-1 overflow-auto bg-[#fbfcfd]">
                {activeEntry.isBinary ? (
                  <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                    <FileText className="h-8 w-8 text-[#9aa3b0]" />
                    <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#5a6270]">
                      {copy.binaryFileNotice}
                    </p>
                  </div>
                ) : (
                  <pre className="p-4 font-mono text-[12px] leading-[1.6] text-[#1f2937] whitespace-pre">
                    {activeEntry.contentText?.slice(0, 60000)}
                  </pre>
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-xs text-[#6e7785]">
              {copy.selectFilePrompt}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
