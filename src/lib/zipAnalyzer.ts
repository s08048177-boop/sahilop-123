import JSZip from 'jszip';
import { AnalyzedProject, PreflightIssue, ProjectKind, ZipEntryItem } from '../types';

const TEXT_EXTENSIONS = new Set([
  'html', 'htm', 'css', 'scss', 'sass', 'less', 'js', 'mjs', 'cjs', 'jsx',
  'ts', 'tsx', 'json', 'xml', 'svg', 'md', 'txt', 'yaml', 'yml', 'toml',
  'gradle', 'kts', 'properties', 'java', 'kt', 'dart', 'py', 'rb', 'php',
  'sh', 'bat', 'cmd', 'env', 'gitignore', 'htaccess', 'sql', 'csv', 'webmanifest',
]);

const MIME_MAP: Record<string, string> = {
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  js: 'application/javascript',
  mjs: 'application/javascript',
  cjs: 'application/javascript',
  json: 'application/json',
  xml: 'application/xml',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  webm: 'video/webm',
  pdf: 'application/pdf',
};

const SKIP_EXACT = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

function getExtension(path: string): string {
  const name = path.split('/').pop() || '';
  const dot = name.lastIndexOf('.');
  if (dot <= 0) {
    return name.toLowerCase();
  }
  return name.slice(dot + 1).toLowerCase();
}

function isLikelyText(path: string, bytes: Uint8Array): boolean {
  const ext = getExtension(path);
  const name = (path.split('/').pop() || '').toLowerCase();
  if (name === 'dockerfile' || name === 'makefile' || name === 'gradlew') return true;
  if (TEXT_EXTENSIONS.has(ext)) return true;
  if (bytes.length === 0) return true;
  const sampleLen = Math.min(bytes.length, 512);
  let suspicious = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if (b === 0) return false;
    if (b < 7 || (b > 14 && b < 32)) suspicious++;
  }
  return suspicious / sampleLen < 0.05;
}

export function sanitizePackageId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/\.zip$/i, '')
    .replace(/[^a-z0-9]+/g, '')
    .replace(/^[0-9]+/, '');
  const slug = cleaned.length >= 2 ? cleaned.slice(0, 24) : 'myapp';
  return `com.app.${slug}`;
}

export function isValidPackageId(id: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,}$/.test(id.trim());
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const val = bytes / Math.pow(k, i);
  return `${val >= 100 || i === 0 ? Math.round(val) : val.toFixed(1)} ${sizes[i]}`;
}

export function countRootAbsolutePaths(html: string): number {
  const regex = /(?:src|href)\s*=\s*["']\/(?!\/)([^"']*)["']/gi;
  let count = 0;
  while (regex.exec(html) !== null) {
    count++;
  }
  return count;
}

function titleFromZipName(name: string): string {
  return name
    .replace(/\.zip$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ') || 'My Android App';
}

function findCommonRootPrefix(paths: string[]): string {
  if (paths.length === 0) return '';
  const split = paths.map((p) => p.split('/'));
  const firstDir = split[0][0];
  if (!firstDir || split[0].length < 2) return '';
  const allShare = split.every((parts) => parts.length >= 2 && parts[0] === firstDir);
  return allShare ? `${firstDir}/` : '';
}

export async function analyzeZipFile(file: File | Blob, fileName: string): Promise<AnalyzedProject> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  const rawPaths: string[] = [];
  let skippedNodeModulesCount = 0;

  zip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normalized) return;
    if (normalized.startsWith('__MACOSX/') || normalized.includes('/__MACOSX/')) return;
    const baseName = normalized.split('/').pop() || '';
    if (SKIP_EXACT.has(baseName)) return;
    if (normalized.startsWith('node_modules/') || normalized.includes('/node_modules/')) {
      skippedNodeModulesCount++;
      return;
    }
    rawPaths.push(normalized);
  });

  if (rawPaths.length === 0) {
    throw new Error('EMPTY_ZIP');
  }

  const rootPrefixStripped = findCommonRootPrefix(rawPaths);
  const entries: ZipEntryItem[] = [];
  const decoder = new TextDecoder('utf-8', { fatal: false });

  for (const origPath of rawPaths) {
    const zipObj = zip.file(origPath);
    if (!zipObj) continue;
    const rawBytes = await zipObj.async('uint8array');
    const cleanPath = rootPrefixStripped ? origPath.slice(rootPrefixStripped.length) : origPath;
    if (!cleanPath) continue;

    const parts = cleanPath.split('/');
    const name = parts.pop() || cleanPath;
    const dir = parts.join('/');
    const extension = getExtension(cleanPath);
    const isBinary = !isLikelyText(cleanPath, rawBytes);
    const contentText = isBinary ? undefined : decoder.decode(rawBytes);
    const lineCount = contentText ? contentText.split(/\r?\n/).length : 0;

    entries.push({
      path: cleanPath,
      name,
      dir,
      size: rawBytes.byteLength,
      isBinary,
      mimeType: MIME_MAP[extension] || (isBinary ? 'application/octet-stream' : 'text/plain'),
      extension,
      contentText,
      rawBytes,
      lineCount,
    });
  }

  entries.sort((a, b) => a.path.localeCompare(b.path));

  const pathSet = new Set(entries.map((e) => e.path.toLowerCase()));
  const byPath = new Map(entries.map((e) => [e.path.toLowerCase(), e]));

  const htmlFiles = entries
    .filter((e) => (e.extension === 'html' || e.extension === 'htm') && !e.isBinary)
    .map((e) => e.path);

  const distIndex = htmlFiles.find((p) => /^(dist|build|out|www)\/index\.html$/i.test(p));
  const rootIndex = htmlFiles.find((p) => p.toLowerCase() === 'index.html');
  const entryHtml = rootIndex || distIndex || htmlFiles[0] || '';

  const manifestEntry = entries.find((e) => /androidmanifest\.xml$/i.test(e.path));
  const gradleEntry = entries.find((e) => /(^|\/)(app\/)?build\.gradle(\.kts)?$/i.test(e.path));
  const pubspecEntry = entries.find((e) => /(^|\/)pubspec\.yaml$/i.test(e.path));
  const pkgJsonEntry = byPath.get('package.json');

  let hasPackageJson = Boolean(pkgJsonEntry);
  let hasBuildScript = false;
  let pkgName = '';
  let pkgVersion = '';
  let isReactNative = false;
  let isWebFramework = false;

  if (pkgJsonEntry?.contentText) {
    try {
      const pkg = JSON.parse(pkgJsonEntry.contentText);
      if (typeof pkg.name === 'string') pkgName = pkg.name;
      if (typeof pkg.version === 'string') pkgVersion = pkg.version;
      hasBuildScript = Boolean(pkg.scripts && pkg.scripts.build);
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps['react-native'] || deps['expo']) isReactNative = true;
      if (deps['vite'] || deps['react'] || deps['vue'] || deps['next'] || deps['svelte'] || deps['@angular/core']) {
        isWebFramework = true;
      }
    } catch {
      // ignore malformed package.json
    }
  }

  let detectedAndroidRoot = '';
  let projectKind: ProjectKind = 'unknown';

  if (pubspecEntry) {
    projectKind = 'flutter';
  } else if (isReactNative) {
    projectKind = 'react-native';
  } else if (manifestEntry && gradleEntry) {
    projectKind = 'android-gradle';
    const appIdx = manifestEntry.path.toLowerCase().indexOf('/app/src/');
    if (appIdx > 0) {
      detectedAndroidRoot = manifestEntry.path.slice(0, appIdx + 1);
    }
  } else if (distIndex && isWebFramework) {
    projectKind = 'web-framework-dist';
  } else if (isWebFramework && !rootIndex) {
    projectKind = 'web-framework-src';
  } else if (isWebFramework && rootIndex) {
    const rootHtmlContent = byPath.get(rootIndex.toLowerCase())?.contentText || '';
    if (/src\/main\.(t|j)sx?/i.test(rootHtmlContent)) {
      projectKind = 'web-framework-src';
    } else {
      projectKind = 'web-static';
    }
  } else if (htmlFiles.length > 0) {
    projectKind = 'web-static';
  }

  // Detect app name, package ID, version
  let detectedName = titleFromZipName(fileName);
  let detectedPackageId = sanitizePackageId(pkgName || fileName);
  let detectedVersion = pkgVersion || '1.0.0';

  if (entryHtml) {
    const htmlContent = byPath.get(entryHtml.toLowerCase())?.contentText || '';
    const titleMatch = htmlContent.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch && titleMatch[1].trim()) {
      detectedName = titleMatch[1].trim().slice(0, 40);
    }
  }
  if (pkgName && detectedName === titleFromZipName(fileName)) {
    detectedName = titleFromZipName(pkgName).slice(0, 40);
  }

  if (manifestEntry?.contentText) {
    const pkgMatch = manifestEntry.contentText.match(/package\s*=\s*["']([^"']+)["']/);
    if (pkgMatch && isValidPackageId(pkgMatch[1])) {
      detectedPackageId = pkgMatch[1];
    }
    const labelMatch = manifestEntry.contentText.match(/android:label\s*=\s*["']([^@"']+)["']/);
    if (labelMatch) detectedName = labelMatch[1].slice(0, 40);
  }

  if (gradleEntry?.contentText) {
    const appIdMatch = gradleEntry.contentText.match(/applicationId\s*=?\s*["']([^"']+)["']/);
    if (appIdMatch && isValidPackageId(appIdMatch[1])) {
      detectedPackageId = appIdMatch[1];
    }
    const verMatch = gradleEntry.contentText.match(/versionName\s*=?\s*["']([^"']+)["']/);
    if (verMatch) detectedVersion = verMatch[1];
  }

  if (pubspecEntry?.contentText) {
    const nameMatch = pubspecEntry.contentText.match(/^name:\s*([a-zA-Z0-9_]+)/m);
    if (nameMatch) {
      detectedName = titleFromZipName(nameMatch[1]);
      detectedPackageId = sanitizePackageId(nameMatch[1]);
    }
    const verMatch = pubspecEntry.contentText.match(/^version:\s*([0-9]+\.[0-9]+\.[0-9]+)/m);
    if (verMatch) detectedVersion = verMatch[1];
  }

  // Count root-absolute asset paths in HTML files
  let absolutePathRefs = 0;
  for (const hPath of htmlFiles) {
    const content = byPath.get(hPath.toLowerCase())?.contentText || '';
    absolutePathRefs += countRootAbsolutePaths(content);
  }

  // Build preflight compatibility checklist
  const preflightIssues: PreflightIssue[] = [];

  if (projectKind === 'android-gradle') {
    preflightIssues.push({
      id: 'native-android',
      severity: 'ready',
      titleHi: 'Native Android Gradle project mila',
      titleEn: 'Native Android Gradle project detected',
      detailHi: 'Aapka poora Java/Kotlin/XML code safe rahega. Export me updated icons aur cloud APK build workflow add hoga.',
      detailEn: 'Your existing Java/Kotlin/XML code is preserved. Export adds updated icons and a cloud APK workflow.',
    });
  } else if (projectKind === 'web-framework-src') {
    preflightIssues.push({
      id: 'needs-build',
      severity: 'warning',
      titleHi: 'Unbuilt React / Vite / TS source code detected',
      titleEn: 'Unbuilt React / Vite / TypeScript source detected',
      detailHi: 'Android WebView direct .jsx/.tsx file nahi chalata. Export ZIP ke GitHub workflow me npm run build step add kiya jayega ya pehle dist/ folder upload karein.',
      detailEn: 'Android WebView cannot run raw .jsx/.tsx files directly. Best results come from uploading the built dist/ folder (or keeping npm run build enabled).',
    });
  } else if (projectKind === 'flutter') {
    preflightIssues.push({
      id: 'flutter-notice',
      severity: 'warning',
      titleHi: 'Flutter project detected (pubspec.yaml)',
      titleEn: 'Flutter project detected (pubspec.yaml)',
      detailHi: 'Flutter apps ke liye special Flutter SDK workflow zaroori hota hai. Is export me hum aapke source code ko Android packaging template ke saath bundle karte hain.',
      detailEn: 'Flutter projects require the Flutter SDK to compile natively. Check export README for Flutter GitHub Actions build commands.',
    });
  } else if (projectKind === 'react-native') {
    preflightIssues.push({
      id: 'rn-notice',
      severity: 'warning',
      titleHi: 'React Native / Expo project detected',
      titleEn: 'React Native / Expo project detected',
      detailHi: 'React Native ke liye Expo EAS Build ya native Gradle build use hota hai. Aapke source files README guide ke saath pack honge.',
      detailEn: 'React Native apps compile via Expo EAS or native Gradle builds. Export includes step-by-step build instructions.',
    });
  } else if (entryHtml) {
    preflightIssues.push({
      id: 'entry-ok',
      severity: 'ready',
      titleHi: `Entry file ready: ${entryHtml}`,
      titleEn: `Entry file ready: ${entryHtml}`,
      detailHi: 'Yeh HTML file Android app open hote hi offline WebView ke andar turant load hogi.',
      detailEn: 'This HTML file will load immediately inside the offline Android WebView when the app launches.',
    });
  } else {
    preflightIssues.push({
      id: 'missing-html',
      severity: 'error',
      titleHi: 'Koi index.html ya AndroidManifest.xml nahi mila',
      titleEn: 'No index.html or AndroidManifest.xml found',
      detailHi: 'APK banane ke liye ZIP me kam se kam index.html (web app) ya Android Gradle files honi chahiye.',
      detailEn: 'Include either an index.html (for web apps) or native Android Gradle files so the app has an entry point.',
    });
  }

  if (absolutePathRefs > 0 && projectKind !== 'android-gradle') {
    preflightIssues.push({
      id: 'abs-paths',
      severity: 'warning',
      titleHi: `${absolutePathRefs} root-absolute paths mile (/css, /js, /assets)`,
      titleEn: `Found ${absolutePathRefs} root-absolute paths (/css, /js, /assets)`,
      detailHi: 'Android file:///android_asset/ ke andar leading slash (/) se files fail ho jaati hain. Niche auto-fix ON rakhein.',
      detailEn: 'Paths starting with "/" break under file:///android_asset/. Keep Auto-Fix enabled to convert them to relative "./" paths.',
      fixable: true,
    });
  }

  if (skippedNodeModulesCount > 0) {
    preflightIssues.push({
      id: 'skipped-nm',
      severity: 'ready',
      titleHi: `${skippedNodeModulesCount} node_modules files automatically skip ki gayi`,
      titleEn: `Skipped ${skippedNodeModulesCount} node_modules files`,
      detailHi: 'Android APK ke andar node_modules ki zaroorat nahi hoti — isse export size chhota aur fast rehta hai.',
      detailEn: 'node_modules files are excluded to keep the exported Android project compact and fast.',
    });
  }

  if (!pathSet.has('androidmanifest.xml') && projectKind === 'web-static') {
    preflightIssues.push({
      id: 'manifest-auto',
      severity: 'ready',
      titleHi: 'AndroidManifest.xml, Gradle aur MainActivity auto-generate honge',
      titleEn: 'AndroidManifest.xml, Gradle & MainActivity auto-generated',
      detailHi: 'Aapko khud Android Studio configuration likhne ki zaroorat nahi hai.',
      detailEn: 'All native wrapper, Gradle build config, and launcher icons are generated automatically.',
    });
  }

  const totalUncompressedSize = entries.reduce((sum, e) => sum + e.size, 0);
  const totalLines = entries.reduce((sum, e) => sum + e.lineCount, 0);

  return {
    zipFileName: fileName,
    zipFileSize: file.size,
    rootPrefixStripped,
    entries,
    skippedNodeModulesCount,
    totalFiles: entries.length,
    totalUncompressedSize,
    totalLines,
    projectKind,
    htmlFiles,
    entryHtml,
    detectedName,
    detectedPackageId,
    detectedVersion,
    detectedAndroidRoot,
    absolutePathRefs,
    hasPackageJson,
    hasBuildScript,
    preflightIssues,
  };
}

/**
 * Generates a realistic, interactive sample web app ZIP right inside the browser
 * so anyone can test previewing, icon generation, path fixing, and full export immediately.
 */
export async function createSampleProjectZip(): Promise<{ blob: Blob; fileName: string }> {
  const zip = new JSZip();

  zip.file(
    'index.html',
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Pocket Ledger</title>
  <link rel="stylesheet" href="/style.css" />
</head>
<body>
  <main class="app">
    <header class="topbar">
      <h1>Pocket Ledger</h1>
      <p class="subtitle">Daily Income &amp; Expense Tracker</p>
    </header>

    <section class="balance-card">
      <span class="label">Total Balance</span>
      <strong id="balance" class="amount">$ 0</strong>
      <div class="split">
        <div>
          <span class="mini-label">Income</span>
          <span id="income" class="mini-val plus">$ 0</span>
        </div>
        <div>
          <span class="mini-label">Expense</span>
          <span id="expense" class="mini-val minus">$ 0</span>
        </div>
      </div>
    </section>

    <form id="tx-form" class="entry-form">
      <input id="title-input" type="text" placeholder="Item (e.g. Coffee, Groceries, Salary)" required />
      <div class="row">
        <input id="amount-input" type="number" placeholder="Amount $" min="1" required />
        <select id="type-input">
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
      </div>
      <button type="submit">Add Entry</button>
    </form>

    <section class="list-wrap">
      <h2>Recent Entries</h2>
      <ul id="tx-list" class="tx-list"></ul>
    </section>
  </main>
  <script src="/app.js"></script>
</body>
</html>
`
  );

  zip.file(
    'style.css',
    `* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
body { background: #f4f6f5; color: #121816; min-height: 100vh; }
.app { max-width: 440px; margin: 0 auto; padding: 18px 16px 32px; }
.topbar h1 { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
.subtitle { font-size: 13px; color: #5b6862; margin-top: 2px; }
.balance-card {
  margin-top: 16px; background: #14532d; color: #fff;
  padding: 20px; border-radius: 16px;
}
.label { font-size: 12px; opacity: 0.8; }
.amount { display: block; font-size: 30px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
.split { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.18); }
.mini-label { display: block; font-size: 11px; opacity: 0.78; }
.mini-val { font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; }
.plus { color: #bbf7d0; }
.minus { color: #fecaca; }
.entry-form { margin-top: 16px; background: #fff; padding: 14px; border-radius: 14px; border: 1px solid #e2e7e4; display: grid; gap: 10px; }
.entry-form input, .entry-form select {
  width: 100%; padding: 11px 12px; border: 1px solid #d4dcd8; border-radius: 10px; font-size: 14px; background: #fff; color: #121816;
}
.row { display: grid; grid-template-columns: 1.2fr 1fr; gap: 10px; }
.entry-form button {
  padding: 12px; border: 0; border-radius: 10px; background: #15803d; color: #fff; font-weight: 600; font-size: 14px; cursor: pointer;
}
.list-wrap { margin-top: 18px; }
.list-wrap h2 { font-size: 14px; font-weight: 600; color: #39443f; margin-bottom: 10px; }
.tx-list { list-style: none; display: grid; gap: 8px; }
.tx-item {
  background: #fff; border: 1px solid #e2e7e4; border-radius: 12px; padding: 12px 14px;
  display: flex; justify-content: space-between; align-items: center; gap: 10px;
}
.tx-title { font-size: 14px; font-weight: 600; }
.tx-type { font-size: 11px; color: #64706a; margin-top: 2px; }
.tx-amt { font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
.tx-amt.income { color: #15803d; }
.tx-amt.expense { color: #dc2626; }
.del-btn { border: 0; background: transparent; color: #94a39c; font-size: 16px; cursor: pointer; padding: 2px 6px; }
`
  );

  zip.file(
    'app.js',
    `const STORAGE_KEY = 'pocket_ledger_entries';
let entries = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || [
  { id: 1, title: 'Freelance Payment', amount: 1200, type: 'income' },
  { id: 2, title: 'Mobile Plan', amount: 35, type: 'expense' },
  { id: 3, title: 'Groceries', amount: 92, type: 'expense' }
];

const fmt = (n) => '$ ' + Number(n).toLocaleString('en-US');

function render() {
  const income = entries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const expense = entries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
  document.getElementById('balance').textContent = fmt(income - expense);
  document.getElementById('income').textContent = fmt(income);
  document.getElementById('expense').textContent = fmt(expense);

  const list = document.getElementById('tx-list');
  list.innerHTML = '';
  entries.slice().reverse().forEach((item) => {
    const li = document.createElement('li');
    li.className = 'tx-item';
    li.innerHTML =
      '<div><div class="tx-title"></div><div class="tx-type"></div></div>' +
      '<div style="display:flex;align-items:center;gap:6px;">' +
      '<span class="tx-amt ' + item.type + '"></span>' +
      '<button class="del-btn" aria-label="Delete">×</button></div>';
    li.querySelector('.tx-title').textContent = item.title;
    li.querySelector('.tx-type').textContent = item.type === 'income' ? 'Income' : 'Expense';
    li.querySelector('.tx-amt').textContent = (item.type === 'income' ? '+ ' : '- ') + fmt(item.amount);
    li.querySelector('.del-btn').onclick = () => {
      entries = entries.filter((e) => e.id !== item.id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      render();
    };
    list.appendChild(li);
  });
}

document.getElementById('tx-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const titleEl = document.getElementById('title-input');
  const amountEl = document.getElementById('amount-input');
  const typeEl = document.getElementById('type-input');
  const title = titleEl.value.trim();
  const amount = Number(amountEl.value);
  if (!title || amount <= 0) return;
  entries.push({ id: Date.now(), title, amount, type: typeEl.value });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  titleEl.value = '';
  amountEl.value = '';
  render();
});

render();
`
  );

  zip.file(
    'README.md',
    `# Pocket Ledger\n\nSimple offline-first daily income and expense tracker built with HTML, CSS, and JavaScript.\n`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, fileName: 'pocket-ledger-app.zip' };
}
