export type Language = 'hi' | 'en';

export type ProjectKind =
  | 'web-static'
  | 'web-framework-dist'
  | 'web-framework-src'
  | 'android-gradle'
  | 'flutter'
  | 'react-native'
  | 'unknown';

export type WorkspaceTab = 'files' | 'settings' | 'export';

export type ScreenOrientation = 'portrait' | 'landscape' | 'unspecified';

export type PermissionKey =
  | 'INTERNET'
  | 'ACCESS_NETWORK_STATE'
  | 'CAMERA'
  | 'RECORD_AUDIO'
  | 'READ_EXTERNAL_STORAGE'
  | 'WRITE_EXTERNAL_STORAGE'
  | 'ACCESS_FINE_LOCATION'
  | 'ACCESS_COARSE_LOCATION'
  | 'VIBRATE'
  | 'POST_NOTIFICATIONS';

export interface ZipEntryItem {
  path: string;
  name: string;
  dir: string;
  size: number;
  isBinary: boolean;
  mimeType: string;
  extension: string;
  contentText?: string;
  rawBytes: Uint8Array;
  lineCount: number;
}

export interface PreflightIssue {
  id: string;
  severity: 'ready' | 'warning' | 'error';
  titleHi: string;
  titleEn: string;
  detailHi: string;
  detailEn: string;
  fixable?: boolean;
}

export interface AnalyzedProject {
  zipFileName: string;
  zipFileSize: number;
  rootPrefixStripped: string;
  entries: ZipEntryItem[];
  skippedNodeModulesCount: number;
  totalFiles: number;
  totalUncompressedSize: number;
  totalLines: number;
  projectKind: ProjectKind;
  htmlFiles: string[];
  entryHtml: string;
  detectedName: string;
  detectedPackageId: string;
  detectedVersion: string;
  detectedAndroidRoot: string;
  absolutePathRefs: number;
  hasPackageJson: boolean;
  hasBuildScript: boolean;
  preflightIssues: PreflightIssue[];
}

export interface AndroidConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  orientation: ScreenOrientation;
  themeColor: string;
  statusBarColor: string;
  splashBgColor: string;
  fullscreen: boolean;
  enableJavaScript: boolean;
  enableDomStorage: boolean;
  enableZoom: boolean;
  enablePullToRefresh: boolean;
  enableFileUpload: boolean;
  allowCleartextHttp: boolean;
  autoFixPaths: boolean;
  entryHtml: string;
  permissions: Record<PermissionKey, boolean>;
  customIconDataUrl: string | null;
  iconBackground: string;
}

export interface IconDensityAsset {
  folder: string;
  size: number;
  squareBlob: Blob;
  roundBlob: Blob;
  previewUrl: string;
}

export interface GeneratedArtifactFiles {
  manifestXml: string;
  mainActivityJava: string;
  appBuildGradle: string;
  rootBuildGradle: string;
  settingsGradle: string;
  gradleProperties: string;
  stringsXml: string;
  colorsXml: string;
  themesXml: string;
  activityMainXml: string;
  networkSecurityXml: string;
  githubWorkflowYml: string;
  buildScriptSh: string;
  buildScriptBat: string;
  readmeMd: string;
}
