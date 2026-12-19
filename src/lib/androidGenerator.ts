import JSZip from 'jszip';
import {
  AnalyzedProject,
  AndroidConfig,
  GeneratedArtifactFiles,
  IconDensityAsset,
  PermissionKey,
  ZipEntryItem,
} from '../types';
import { generateAndroidIcons } from './iconGenerator';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

function normalizeHex(hex: string, fallback = '#15803D'): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : fallback;
}

function isDarkHex(hex: string): boolean {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 < 150;
}

export function fixRootAbsolutePaths(html: string): string {
  return html.replace(
    /((?:src|href)\s*=\s*["'])\/(?!\/)([^"']*)(["'])/gi,
    (_m, prefix: string, rest: string, quote: string) => `${prefix}./${rest}${quote}`
  );
}

function getSafeEntryHtml(path: string): string {
  const normalized = path.replace(/^\/+/, '').replace(/\\/g, '/');
  return normalized || 'index.html';
}

export function generateAndroidArtifacts(
  project: AnalyzedProject,
  config: AndroidConfig
): GeneratedArtifactFiles {
  const pkg = config.packageId.trim() || 'com.app.myapp';
  const safeAppName = escapeXml(config.appName.trim() || 'My App');
  const themeColor = normalizeHex(config.themeColor, '#15803D');
  const statusBarColor = normalizeHex(config.statusBarColor, themeColor);
  const splashBgColor = normalizeHex(config.splashBgColor, '#FFFFFF');
  const lightStatusBar = !isDarkHex(statusBarColor);
  const entryFile = getSafeEntryHtml(config.entryHtml || project.entryHtml || 'index.html');
  const projectSlug = pkg.split('.').pop() || 'app';

  const enabledPermissions = (Object.keys(config.permissions) as PermissionKey[]).filter(
    (k) => config.permissions[k]
  );

  const permissionsXml = enabledPermissions
    .map((perm) => {
      if (perm === 'READ_EXTERNAL_STORAGE' || perm === 'WRITE_EXTERNAL_STORAGE') {
        return `    <uses-permission android:name="android.permission.${perm}" android:maxSdkVersion="32" />`;
      }
      return `    <uses-permission android:name="android.permission.${perm}" />`;
    })
    .join('\n');

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

${permissionsXml || '    <!-- No extra permissions requested -->'}

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:hardwareAccelerated="true"
        android:usesCleartextTraffic="${config.allowCleartextHttp ? 'true' : 'false'}"
        android:networkSecurityConfig="@xml/network_security_config"
        android:theme="@style/Theme.ZipToApkApp">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="${config.orientation}"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

  const mainActivityJava = `package ${pkg};

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
${config.enablePullToRefresh ? 'import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;\n' : ''}
public class MainActivity extends AppCompatActivity {

    private static final String START_URL = "file:///android_asset/www/${entryFile}";
    private WebView webView;
${config.enablePullToRefresh ? '    private SwipeRefreshLayout swipeRefresh;\n' : ''}${
    config.enableFileUpload
      ? '    private ValueCallback<Uri[]> filePathCallback;\n    private ActivityResultLauncher<Intent> fileChooserLauncher;\n'
      : ''
  }
    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        configureWindow();
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webview);
        webView.setBackgroundColor(Color.parseColor("${splashBgColor}"));
${
  config.enablePullToRefresh
    ? `        swipeRefresh = findViewById(R.id.swipe_refresh);
        swipeRefresh.setColorSchemeColors(Color.parseColor("${themeColor}"));
        swipeRefresh.setOnRefreshListener(() -> webView.reload());
`
    : ''
}${
    config.enableFileUpload
      ? `        fileChooserLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (filePathCallback == null) return;
                Uri[] results = null;
                if (result.getResultCode() == RESULT_OK && result.getData() != null) {
                    Intent data = result.getData();
                    if (data.getClipData() != null) {
                        int count = data.getClipData().getItemCount();
                        results = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    } else if (data.getData() != null) {
                        results = new Uri[]{ data.getData() };
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
        );
`
      : ''
  }
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(${config.enableJavaScript ? 'true' : 'false'});
        settings.setDomStorageEnabled(${config.enableDomStorage ? 'true' : 'false'});
        settings.setDatabaseEnabled(${config.enableDomStorage ? 'true' : 'false'});
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(${config.enableZoom ? 'true' : 'false'});
        settings.setBuiltInZoomControls(${config.enableZoom ? 'true' : 'false'});
        settings.setDisplayZoomControls(false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() != null ? uri.getScheme() : "";
                if ("file".equals(scheme)) {
                    return false;
                }
                if ("tel".equals(scheme) || "mailto".equals(scheme) || "sms".equals(scheme) || "whatsapp".equals(scheme)) {
                    openExternal(uri);
                    return true;
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
${config.enablePullToRefresh ? '                if (swipeRefresh != null) swipeRefresh.setRefreshing(false);\n' : ''}            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                callback.invoke(origin, ${config.permissions.ACCESS_FINE_LOCATION || config.permissions.ACCESS_COARSE_LOCATION ? 'true' : 'false'}, false);
            }
${
  config.enableFileUpload
    ? `
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    fileChooserLauncher.launch(intent);
                    return true;
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }`
    : ''
}
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    private void openExternal(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            Toast.makeText(this, "No app found to handle link", Toast.LENGTH_SHORT).show();
        }
    }

    private void configureWindow() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(Color.parseColor("${statusBarColor}"));
        }
        if (${config.fullscreen ? 'true' : 'false'}) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                window.setDecorFitsSystemWindows(false);
                WindowInsetsController controller = window.getInsetsController();
                if (controller != null) {
                    controller.hide(android.view.WindowInsets.Type.statusBars());
                    controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                }
            } else {
                window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                );
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && ${lightStatusBar ? 'true' : 'false'}) {
            window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
`;

  const activityMainXml = config.enablePullToRefresh
    ? `<?xml version="1.0" encoding="utf-8"?>
<androidx.swiperefreshlayout.widget.SwipeRefreshLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/swipe_refresh"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <WebView
        android:id="@+id/webview"
        android:layout_width="match_parent"
        android:layout_height="match_parent" />

</androidx.swiperefreshlayout.widget.SwipeRefreshLayout>
`
    : `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/splash_bg">

    <WebView
        android:id="@+id/webview"
        android:layout_width="match_parent"
        android:layout_height="match_parent" />

</FrameLayout>
`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${safeAppName}</string>
</resources>
`;

  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">${themeColor}</color>
    <color name="statusBarColor">${statusBarColor}</color>
    <color name="splash_bg">${splashBgColor}</color>
</resources>
`;

  const themesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.ZipToApkApp" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/statusBarColor</item>
        <item name="colorAccent">@color/colorPrimary</item>
        <item name="android:windowBackground">@color/splash_bg</item>
    </style>
</resources>
`;

  const networkSecurityXml = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="${config.allowCleartextHttp ? 'true' : 'false'}">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`;

  const appBuildGradle = `plugins {
    id 'com.android.application'
}

android {
    namespace '${pkg}'
    compileSdk ${config.targetSdk}

    defaultConfig {
        applicationId '${pkg}'
        minSdk ${config.minSdk}
        targetSdk ${config.targetSdk}
        versionCode ${Math.max(1, Math.round(config.versionCode))}
        versionName '${config.versionName.trim() || '1.0.0'}'
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
        debug {
            debuggable true
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
}

dependencies {
    implementation 'androidx.appcompat:appcompat:1.7.0'
    implementation 'androidx.activity:activity:1.9.3'
    implementation 'androidx.core:core:1.13.1'
${config.enablePullToRefresh ? "    implementation 'androidx.swiperefreshlayout:swiperefreshlayout:1.1.0'\n" : ''}}
`;

  const rootBuildGradle = `plugins {
    id 'com.android.application' version '8.5.2' apply false
}
`;

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = '${projectSlug}'
include ':app'
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
android.nonTransitiveRClass=true
`;

  const isNative = project.projectKind === 'android-gradle';

  const githubWorkflowYml = `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout project
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Compile Debug APK
        run: ${
          isNative
            ? `if [ -f "./gradlew" ]; then chmod +x gradlew && ./gradlew assembleDebug; else gradle assembleDebug; fi`
            : `gradle assembleDebug`
        }

      - name: Upload Installable APK
        uses: actions/upload-artifact@v4
        with:
          name: ${projectSlug}-debug-apk
          path: '**/build/outputs/apk/debug/*.apk'
          if-no-files-found: error
`;

  const buildScriptSh = `#!/usr/bin/env bash
set -euo pipefail

echo "Building ${config.appName} Debug APK..."
if [ -f "./gradlew" ]; then
  chmod +x ./gradlew
  ./gradlew assembleDebug
else
  gradle assembleDebug
fi

echo ""
echo "APK built successfully:"
find . -path "*/build/outputs/apk/debug/*.apk"
`;

  const buildScriptBat = `@echo off
echo Building ${config.appName} Debug APK...
if exist gradlew.bat (
  call gradlew.bat assembleDebug
) else (
  call gradle assembleDebug
)
echo.
echo APK ready inside app\\build\\outputs\\apk\\debug\\
pause
`;

  const readmeMd = `# ${config.appName} — Android APK Build Guide

**Package ID:** \`${pkg}\`  
**Version:** \`${config.versionName}\` (code \`${config.versionCode}\`)  
**Min SDK:** API ${config.minSdk} · **Target SDK:** API ${config.targetSdk}

---

## Method 1: Build APK in the Cloud (Free GitHub Actions — No PC Required)

1. Sign in to [github.com](https://github.com) and create a **New Repository** (public or private).
2. Extract this ZIP and upload or push all files to the repository (make sure the \`.github/workflows/build-apk.yml\` folder is included).
3. Open the repository's **Actions** tab, select **Build Android APK**, and click **Run workflow** (it also runs automatically on push to \`main\`).
4. Wait ~2–3 minutes for the build to turn green, then download **${projectSlug}-debug-apk** from the **Artifacts** section.
5. Unzip the downloaded artifact — inside you will find the installable \`app-debug.apk\`!

---

## Method 2: Build Locally in Android Studio or Terminal

1. Extract this ZIP and open the folder in **Android Studio**.
2. Wait for Gradle sync to finish.
3. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)** from the top menu.
4. Or run the included script from a terminal:
   - Windows: \`build-apk.bat\`
   - macOS / Linux: \`./build-apk.sh\`
5. Find the compiled APK at \`app/build/outputs/apk/debug/app-debug.apk\`.

---

## Install the APK on Your Android Phone

1. Download or transfer \`app-debug.apk\` to your Android phone.
2. Tap the file and enable **Allow from this source** if prompted.
3. Tap **Install** and open your app from the home screen!
`;

  return {
    manifestXml,
    mainActivityJava,
    appBuildGradle,
    rootBuildGradle,
    settingsGradle,
    gradleProperties,
    stringsXml,
    colorsXml,
    themesXml,
    activityMainXml,
    networkSecurityXml,
    githubWorkflowYml,
    buildScriptSh,
    buildScriptBat,
    readmeMd,
  };
}

export async function buildProjectExportZip(
  project: AnalyzedProject,
  config: AndroidConfig,
  precomputedIcons?: IconDensityAsset[]
): Promise<{ blob: Blob; fileName: string; icons: IconDensityAsset[] }> {
  const zip = new JSZip();
  const artifacts = generateAndroidArtifacts(project, config);
  const icons =
    precomputedIcons && precomputedIcons.length > 0
      ? precomputedIcons
      : await generateAndroidIcons(config.appName, config.iconBackground, config.customIconDataUrl);

  const safeSlug = (config.appName || 'android-app')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'android-app';

  const isNative = project.projectKind === 'android-gradle';

  if (isNative) {
    // Preserve every single native project file
    for (const entry of project.entries) {
      zip.file(entry.path, entry.rawBytes);
    }
    // Add updated launcher icons if app/src/main/res exists
    const resBase = `${project.detectedAndroidRoot}app/src/main/res`;
    for (const icon of icons) {
      zip.file(`${resBase}/${icon.folder}/ic_launcher.png`, icon.squareBlob);
      zip.file(`${resBase}/${icon.folder}/ic_launcher_round.png`, icon.roundBlob);
    }
  } else {
    // Generate complete Android Gradle WebView project
    zip.file('settings.gradle', artifacts.settingsGradle);
    zip.file('build.gradle', artifacts.rootBuildGradle);
    zip.file('gradle.properties', artifacts.gradleProperties);
    zip.file('app/build.gradle', artifacts.appBuildGradle);
    zip.file('app/proguard-rules.pro', '# Add custom ProGuard rules here if needed.\n');

    const pkgPath = (config.packageId.trim() || 'com.app.myapp').replace(/\./g, '/');
    zip.file(`app/src/main/java/${pkgPath}/MainActivity.java`, artifacts.mainActivityJava);
    zip.file('app/src/main/AndroidManifest.xml', artifacts.manifestXml);
    zip.file('app/src/main/res/layout/activity_main.xml', artifacts.activityMainXml);
    zip.file('app/src/main/res/values/strings.xml', artifacts.stringsXml);
    zip.file('app/src/main/res/values/colors.xml', artifacts.colorsXml);
    zip.file('app/src/main/res/values/themes.xml', artifacts.themesXml);
    zip.file('app/src/main/res/xml/network_security_config.xml', artifacts.networkSecurityXml);

    for (const icon of icons) {
      zip.file(`app/src/main/res/${icon.folder}/ic_launcher.png`, icon.squareBlob);
      zip.file(`app/src/main/res/${icon.folder}/ic_launcher_round.png`, icon.roundBlob);
    }

    // Bundle EVERY file from the user's uploaded ZIP into app/src/main/assets/www/
    for (const entry of project.entries) {
      if (
        config.autoFixPaths &&
        !entry.isBinary &&
        (entry.extension === 'html' || entry.extension === 'htm') &&
        entry.contentText !== undefined
      ) {
        zip.file(`app/src/main/assets/www/${entry.path}`, fixRootAbsolutePaths(entry.contentText));
      } else {
        zip.file(`app/src/main/assets/www/${entry.path}`, entry.rawBytes);
      }
    }
  }

  // Always include automated GitHub Actions Cloud APK Workflow + scripts + README
  zip.file('.github/workflows/build-apk.yml', artifacts.githubWorkflowYml);
  zip.file('build-apk.sh', artifacts.buildScriptSh, { unixPermissions: '755' });
  zip.file('build-apk.bat', artifacts.buildScriptBat);
  zip.file('README_APK_BUILD.md', artifacts.readmeMd);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { blob, fileName: `${safeSlug}-android-apk-project.zip`, icons };
}

export async function buildIconsOnlyZip(icons: IconDensityAsset[], appName: string): Promise<Blob> {
  const zip = new JSZip();
  for (const icon of icons) {
    zip.file(`res/${icon.folder}/ic_launcher.png`, icon.squareBlob);
    zip.file(`res/${icon.folder}/ic_launcher_round.png`, icon.roundBlob);
  }
  zip.file('README.txt', `Generated Android launcher icons for ${appName}.\nCopy the res/ folders into app/src/main/res/.\n`);
  return zip.generateAsync({ type: 'blob' });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  downloadBlob(blob, filename);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function resolveRelativePath(baseDir: string, refPath: string): string {
  const cleaned = refPath.split('?')[0].split('#')[0].trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('/')) return cleaned.slice(1);
  const baseParts = baseDir ? baseDir.split('/').filter(Boolean) : [];
  for (const part of cleaned.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') baseParts.pop();
    else baseParts.push(part);
  }
  return baseParts.join('/');
}

/**
 * Builds a self-contained HTML preview by inlining local CSS, JS, and small images
 * from the uploaded ZIP so the user sees their actual app working inside the phone frame.
 */
export function buildSelfContainedPreviewHtml(project: AnalyzedProject, entryPath: string): string | null {
  const byPath = new Map<string, ZipEntryItem>();
  for (const entry of project.entries) {
    byPath.set(entry.path.toLowerCase(), entry);
  }

  const target = byPath.get(entryPath.toLowerCase());
  if (!target || target.isBinary || !target.contentText) return null;

  const baseDir = target.dir;
  let html = target.contentText;

  // Inline local <link rel="stylesheet" href="...">
  html = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
    (match, href: string) => {
      if (/^(https?:|data:|\/\/)/i.test(href)) return match;
      const resolved = resolveRelativePath(baseDir, href);
      const cssEntry = byPath.get(resolved.toLowerCase());
      if (cssEntry?.contentText) {
        return `<style>${cssEntry.contentText}</style>`;
      }
      return match;
    }
  );

  // Also handle href before rel
  html = html.replace(
    /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']stylesheet["'][^>]*>/gi,
    (match, href: string) => {
      if (/^(https?:|data:|\/\/)/i.test(href)) return match;
      const resolved = resolveRelativePath(baseDir, href);
      const cssEntry = byPath.get(resolved.toLowerCase());
      if (cssEntry?.contentText) {
        return `<style>${cssEntry.contentText}</style>`;
      }
      return match;
    }
  );

  // Inline local <script src="..."></script>
  html = html.replace(
    /<script\b([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi,
    (match, before: string, src: string, after: string) => {
      if (/^(https?:|data:|\/\/)/i.test(src)) return match;
      const resolved = resolveRelativePath(baseDir, src);
      const jsEntry = byPath.get(resolved.toLowerCase());
      if (jsEntry?.contentText) {
        const safeJs = jsEntry.contentText.replace(/<\/script>/gi, '<\\/script>');
        const typeAttr = /type\s*=/.test(before + after) ? ' type="module"' : '';
        return `<script${typeAttr}>${safeJs}</script>`;
      }
      return match;
    }
  );

  // Inline local <img src="..."> as data URIs (up to 400KB each)
  html = html.replace(
    /(<img\b[^>]*src=["'])([^"']+)(["'])/gi,
    (match, pre: string, src: string, post: string) => {
      if (/^(https?:|data:|\/\/)/i.test(src)) return match;
      const resolved = resolveRelativePath(baseDir, src);
      const imgEntry = byPath.get(resolved.toLowerCase());
      if (imgEntry && imgEntry.size <= 400 * 1024) {
        const dataUri = `data:${imgEntry.mimeType};base64,${bytesToBase64(imgEntry.rawBytes)}`;
        return `${pre}${dataUri}${post}`;
      }
      return match;
    }
  );

  return html;
}
