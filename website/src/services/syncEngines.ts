/**
 * syncEngines.ts — web ports of the Kotlin blueprint sync/backup engines:
 *   GoogleDriveSyncManager  -> DriveSyncManager (GIS token client + Drive REST v3)
 *   BackupAndReminderManager-> AutoBackupManager (24h) + rearmDocumentReminders()
 *   WorkspaceSyncManager    -> NOT re-implemented here: db.ts already owns the
 *                              SAF/File-System-Access folder (connectWorkspaceFolder,
 *                              writeWorkspaceFile, listWorkspaceFiles) and AppContext
 *                              already pushes `.slate` packages via
 *                              syncDocumentToWorkspace(). A true two-way pull needs a
 *                              binary read on that handle, which db.ts does not expose
 *                              (readWorkspaceText only) — faking it here would be a lie.
 *
 * Honesty rules (no fake success anywhere in this file):
 *  - Drive is `not-configured` until the USER supplies their own Google OAuth
 *    Web client ID (stored in localStorage, see DRIVE_CLIENT_ID_KEY, or the
 *    existing settings.driveClientId field). Nothing is uploaded before that.
 *  - Scope is drive.file: Drive only exposes files this app created/opened.
 *    Pre-existing Drive files will NOT appear in listFiles().
 *  - A browser download is reported as `download-started`, never "saved":
 *    the page cannot confirm the user kept the file.
 *  - Wi-Fi-only gates the CLOUD path only. navigator.connection often cannot
 *    prove Wi-Fi (Chrome desktop exposes no `type`); unknown is allowed but
 *    reported as wifiVerified: null, while a positively cellular/metered
 *    connection is blocked.
 *  - exportFullWorkspaceBackupZip() embeds an exportedAt timestamp, so its
 *    SHA-256 changes on every export: skip-unchanged therefore rarely fires
 *    for the full backup (it updates the same rolling Drive file instead).
 *    Skip-unchanged is exact for stable blobs (documents, .slate packages).
 *
 * Wiring (parent/AppContext — intentionally not done here):
 *  - Settings UI: text field -> new DriveSyncManager().setClientId(value),
 *    status() for the label, signIn() from a click handler.
 *  - On app start: new AutoBackupManager({ destination: 'workspace' }).start()
 *    (respects settings.autoBackupEnabled / wifiOnlyCloudSync).
 *  - Reminders: AppContext already calls db.rearmReminders() on mount; either
 *    keep that OR switch to rearmDocumentReminders() — do not call both, as
 *    db.scheduleReminder does not clear a previous timer for the same id.
 */
import {
  loadReminders,
  loadSettings,
  rearmReminders,
  todayDateKey,
  workspaceFolderInfo,
  writeWorkspaceFile,
} from './db';
import { downloadBlob } from './ocrAndStudy';

/* ================= SHA-256 ================= */

/**
 * Real SHA-256 hex of a string / Blob / ArrayBuffer / Uint8Array.
 * Deliberately NOT db.sha256Hex: that one is string-only and silently falls
 * back to a non-SHA hash when WebCrypto is missing, which would corrupt
 * skip-unchanged comparisons. Here a missing crypto.subtle (non-secure
 * context) is an explicit error instead.
 */
export async function sha256Hex(
  input: string | Blob | ArrayBuffer | Uint8Array,
): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error(
      'SHA-256 unavailable: crypto.subtle requires a secure context (https or localhost).',
    );
  }
  const bytes: BufferSource =
    typeof input === 'string'
      ? new TextEncoder().encode(input)
      : input instanceof Blob
        ? await input.arrayBuffer()
        : input instanceof Uint8Array
          ? (input as BufferSource)
          : input;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/* ================= Network (Wi-Fi-only cloud gate) ================= */

export interface NetworkState {
  online: boolean;
  /** navigator.connection.type when the browser exposes it ('wifi', 'cellular', ...). */
  connectionType: string | null;
  effectiveType: string | null;
  saveData: boolean;
  /** true = proven wifi/ethernet, false = proven metered/cellular, null = unknown. */
  wifiVerified: boolean | null;
}

export function getNetworkState(): NetworkState {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const conn = (nav as Navigator & {
    connection?: { type?: string; effectiveType?: string; saveData?: boolean };
  } | undefined)?.connection;
  const type = conn?.type ?? null;
  const wifiVerified =
    type === 'wifi' || type === 'ethernet'
      ? true
      : type === 'cellular' || type === 'wimax' || conn?.saveData
        ? false
        : null;
  return {
    online: nav?.onLine ?? false,
    connectionType: type,
    effectiveType: conn?.effectiveType ?? null,
    saveData: !!conn?.saveData,
    wifiVerified,
  };
}

/* ================= Google Drive sync ================= */

export const DRIVE_CLIENT_ID_KEY = 'slate_drive_client_id_v1';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DEFAULT_DRIVE_FOLDER = 'Slate Backups';

export type DriveSyncErrorCode =
  | 'not-configured'
  | 'gis-unavailable'
  | 'auth'
  | 'api'
  | 'network';

export class DriveSyncError extends Error {
  readonly code: DriveSyncErrorCode;
  readonly status?: number;
  constructor(code: DriveSyncErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'DriveSyncError';
    this.code = code;
    this.status = status;
  }
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType?: string;
  size?: string;
  modifiedTime?: string;
  trashed?: boolean;
  appProperties?: Record<string, string>;
  md5Checksum?: string;
}

export type DriveManagerState =
  | 'not-configured'
  | 'gis-unavailable'
  | 'signed-out'
  | 'signed-in';

export interface DriveStatus {
  state: DriveManagerState;
  configured: boolean;
  /** Present but not shaped like a Google web client ID (likely a paste error). */
  clientIdLooksValid: boolean;
  gisLoaded: boolean;
  signedIn: boolean;
  tokenExpiresAt: number | null;
  folderName: string;
  scope: string;
  /** Human-readable, honest next step for the UI. */
  message: string;
}

export interface DriveUploadResult {
  action: 'created' | 'updated' | 'skipped-unchanged';
  file: DriveFile;
  sha256: string;
}

export interface DriveSyncItem {
  /** Stable identity across renames, stored in appProperties.slateSyncKey. */
  syncKey: string;
  name: string;
  data: Blob | Uint8Array | string;
  mimeType?: string;
}

export interface DriveSyncReport {
  created: number;
  updated: number;
  skippedUnchanged: number;
  trashed: number;
  errors: Array<{ syncKey: string; message: string }>;
  results: DriveUploadResult[];
}

/* Minimal Google Identity Services surface (no @types/google.accounts dep). */
interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}
interface GisTokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}
interface GisNamespace {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (resp: GisTokenResponse) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => GisTokenClient;
      revoke?: (token: string, done?: () => void) => void;
    };
  };
}

const gisNamespace = (): GisNamespace | null =>
  typeof window !== 'undefined'
    ? ((window as unknown as { google?: GisNamespace }).google ?? null)
    : null;

let gisLoadPromise: Promise<GisNamespace> | null = null;

/** Use window.google if the host page loaded GIS; otherwise inject it once. */
function ensureGisLoaded(): Promise<GisNamespace> {
  const existing = gisNamespace();
  if (existing?.accounts?.oauth2) return Promise.resolve(existing);
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise<GisNamespace>((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new DriveSyncError('gis-unavailable', 'No DOM available to load Google Identity Services.'));
      return;
    }
    const fail = () => {
      gisLoadPromise = null;
      reject(new DriveSyncError(
        'gis-unavailable',
        'Could not load Google Identity Services (accounts.google.com/gsi/client). Check the network connection and try again.',
      ));
    };
    const timer = window.setTimeout(fail, 15_000);
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.slateGis = '1';
    script.onload = () => {
      window.clearTimeout(timer);
      const gis = gisNamespace();
      if (gis?.accounts?.oauth2) resolve(gis);
      else fail();
    };
    script.onerror = () => { window.clearTimeout(timer); fail(); };
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

const escapeDriveQueryValue = (v: string) => v.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const sanitizeSyncKey = (v: string) =>
  v.replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 100) || 'slate-file';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FILE_FIELDS = 'id,name,mimeType,size,modifiedTime,trashed,appProperties,md5Checksum';

export class DriveSyncManager {
  private readonly folderName: string;
  private readonly scope: string;
  private accessToken: string | null = null;
  private tokenExpiresAt: number | null = null;
  private folderIdCache: string | null = null;

  constructor(opts: { folderName?: string; scope?: string; clientId?: string } = {}) {
    this.folderName = opts.folderName ?? DEFAULT_DRIVE_FOLDER;
    this.scope = opts.scope ?? DRIVE_SCOPE;
    if (opts.clientId) this.setClientId(opts.clientId);
  }

  /** User-supplied OAuth Web client ID: own localStorage key, else settings.driveClientId. */
  getClientId(): string | null {
    try {
      const own = localStorage.getItem(DRIVE_CLIENT_ID_KEY)?.trim();
      if (own) return own;
    } catch { /* storage unavailable */ }
    const fromSettings = loadSettings().driveClientId?.trim();
    return fromSettings || null;
  }

  setClientId(clientId: string | null): void {
    const value = clientId?.trim() ?? '';
    if (value && /\s/.test(value)) {
      throw new DriveSyncError('not-configured', 'That does not look like an OAuth client ID (it contains spaces). Paste only the client ID, not a secret or JSON.');
    }
    try {
      if (value) localStorage.setItem(DRIVE_CLIENT_ID_KEY, value);
      else localStorage.removeItem(DRIVE_CLIENT_ID_KEY);
    } catch { /* storage unavailable — getClientId() will keep reporting not-configured */ }
    this.accessToken = null;
    this.tokenExpiresAt = null;
    this.folderIdCache = null;
  }

  isConfigured(): boolean {
    return !!this.getClientId();
  }

  isSignedIn(): boolean {
    return !!this.accessToken && !!this.tokenExpiresAt && this.tokenExpiresAt > Date.now() + 30_000;
  }

  status(): DriveStatus {
    const clientId = this.getClientId();
    const gisLoaded = !!gisNamespace()?.accounts?.oauth2;
    const signedIn = this.isSignedIn();
    const state: DriveManagerState = !clientId
      ? 'not-configured'
      : signedIn
        ? 'signed-in'
        : 'signed-out';
    return {
      state,
      configured: !!clientId,
      clientIdLooksValid: !!clientId && clientId.endsWith('.apps.googleusercontent.com'),
      gisLoaded,
      signedIn,
      tokenExpiresAt: this.tokenExpiresAt,
      folderName: this.folderName,
      scope: this.scope,
      message: !clientId
        ? 'Google Drive sync is not configured. Add your own Google OAuth Web client ID (Google Cloud Console → APIs & Services → Credentials, with the Drive API enabled and this site as an authorised JavaScript origin) to enable it.'
        : signedIn
          ? `Signed in to Google Drive. Files sync to the "${this.folderName}" folder.`
          : 'Client ID saved. Sign in with Google to sync to Drive.',
    };
  }

  /**
   * Interactive sign-in via the GIS token client. Must be called from a user
   * gesture or the popup may be blocked — that surfaces as an 'auth' error,
   * never as a silent success. Token is kept in memory only.
   */
  async signIn(prompt: '' | 'consent' | 'select_account' = ''): Promise<void> {
    const clientId = this.getClientId();
    if (!clientId) {
      throw new DriveSyncError('not-configured', this.status().message);
    }
    const gis = await ensureGisLoaded();
    await new Promise<void>((resolve, reject) => {
      const client = gis.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: this.scope,
        callback: (resp) => {
          if (resp.access_token) {
            this.accessToken = resp.access_token;
            this.tokenExpiresAt = Date.now() + (resp.expires_in ?? 3600) * 1000;
            resolve();
          } else {
            reject(new DriveSyncError(
              'auth',
              `Google sign-in failed${resp.error ? `: ${resp.error}` : ''}${resp.error_description ? ` — ${resp.error_description}` : ''}`,
            ));
          }
        },
        error_callback: (err) => {
          reject(new DriveSyncError(
            'auth',
            err.type === 'popup_closed'
              ? 'Google sign-in popup was closed before finishing.'
              : `Google sign-in failed${err.type ? `: ${err.type}` : ''}${err.message ? ` — ${err.message}` : ''}`,
          ));
        },
      });
      client.requestAccessToken({ prompt });
    });
  }

  signOut(revoke = false): void {
    const token = this.accessToken;
    this.accessToken = null;
    this.tokenExpiresAt = null;
    this.folderIdCache = null;
    if (revoke && token) {
      try { gisNamespace()?.accounts.oauth2.revoke?.(token); } catch { /* best effort */ }
    }
  }

  private async requireToken(): Promise<string> {
    if (!this.isConfigured()) throw new DriveSyncError('not-configured', this.status().message);
    if (!this.isSignedIn()) await this.signIn('');
    if (!this.accessToken) throw new DriveSyncError('auth', 'No Google access token. Sign in again.');
    return this.accessToken;
  }

  private async api<T>(url: string, init: RequestInit = {}): Promise<T> {
    const token = await this.requireToken();
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
      });
    } catch (e) {
      throw new DriveSyncError('network', `Drive request failed (network): ${e instanceof Error ? e.message : String(e)}`);
    }
    const text = await res.text();
    let json: unknown = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON error body */ }
    if (!res.ok) {
      if (res.status === 401) { this.accessToken = null; this.tokenExpiresAt = null; }
      const apiMessage =
        (json as { error?: { message?: string } } | null)?.error?.message ?? text.slice(0, 300);
      throw new DriveSyncError('api', `Drive API error ${res.status}: ${apiMessage || res.statusText}`, res.status);
    }
    return json as T;
  }

  /** List app-visible files (drive.file scope), newest first, all pages. */
  async listFiles(opts: { folderId?: string; query?: string } = {}): Promise<DriveFile[]> {
    const clauses = ['trashed = false'];
    if (opts.folderId) clauses.push(`'${escapeDriveQueryValue(opts.folderId)}' in parents`);
    if (opts.query) clauses.push(opts.query);
    const files: DriveFile[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        q: clauses.join(' and '),
        fields: `nextPageToken,files(${FILE_FIELDS})`,
        orderBy: 'modifiedTime desc',
        pageSize: '100',
        spaces: 'drive',
      });
      if (pageToken) params.set('pageToken', pageToken);
      const page = await this.api<{ files?: DriveFile[]; nextPageToken?: string }>(
        `${DRIVE_API}/files?${params.toString()}`,
      );
      files.push(...(page.files ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return files;
  }

  async findBySyncKey(syncKey: string): Promise<DriveFile | null> {
    const key = sanitizeSyncKey(syncKey);
    const found = await this.listFiles({
      query: `appProperties has { key='slateSyncKey' and value='${escapeDriveQueryValue(key)}' }`,
    });
    return found[0] ?? null;
  }

  /** Find or create the sync folder (app-created, so visible under drive.file). */
  async ensureFolder(): Promise<DriveFile> {
    if (this.folderIdCache) {
      return { id: this.folderIdCache, name: this.folderName, mimeType: 'application/vnd.google-apps.folder' };
    }
    const found = await this.listFiles({
      query: `name = '${escapeDriveQueryValue(this.folderName)}' and mimeType = 'application/vnd.google-apps.folder'`,
    });
    const folder = found[0] ?? await this.api<DriveFile>(
      `${DRIVE_API}/files?fields=${encodeURIComponent(FILE_FIELDS)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: this.folderName,
          mimeType: 'application/vnd.google-apps.folder',
          appProperties: { slateApp: 'slate-web', slateRole: 'sync-folder' },
        }),
      },
    );
    this.folderIdCache = folder.id;
    return folder;
  }

  private multipartBody(metadata: Record<string, unknown>, blob: Blob, mimeType: string)
    : { body: Blob; contentType: string } {
    const boundary = `slate_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      blob,
      `\r\n--${boundary}--`,
    ]);
    return { body, contentType: `multipart/related; boundary=${boundary}` };
  }

  /**
   * Upload one file, skipping when Drive already holds identical bytes
   * (appProperties.slateSha256 match). Identity is the syncKey when given,
   * else name-within-folder. Changed content updates the same Drive file
   * (Drive keeps a revision), it does not create duplicates.
   */
  async uploadFile(item: DriveSyncItem & { folderId?: string }): Promise<DriveUploadResult> {
    const mimeType = item.mimeType ?? (item.data instanceof Blob && item.data.type ? item.data.type : 'application/octet-stream');
    const blob = item.data instanceof Blob
      ? item.data
      : new Blob([item.data as BlobPart], { type: mimeType });
    const hash = await sha256Hex(blob);
    const syncKey = sanitizeSyncKey(item.syncKey || item.name);
    const folderId = item.folderId ?? (await this.ensureFolder()).id;

    const existing = item.syncKey
      ? await this.findBySyncKey(syncKey)
      : (await this.listFiles({
          folderId,
          query: `name = '${escapeDriveQueryValue(item.name)}'`,
        }))[0] ?? null;

    if (existing && existing.appProperties?.slateSha256 === hash) {
      return { action: 'skipped-unchanged', file: existing, sha256: hash };
    }

    const appProperties = {
      ...(existing?.appProperties ?? {}),
      slateApp: 'slate-web',
      slateSyncKey: syncKey,
      slateSha256: hash,
    };
    if (existing) {
      const { body, contentType } = this.multipartBody(
        { name: item.name, appProperties }, blob, mimeType,
      );
      const file = await this.api<DriveFile>(
        `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(existing.id)}?uploadType=multipart&fields=${encodeURIComponent(FILE_FIELDS)}`,
        { method: 'PATCH', headers: { 'Content-Type': contentType }, body },
      );
      return { action: 'updated', file, sha256: hash };
    }
    const { body, contentType } = this.multipartBody(
      { name: item.name, mimeType, parents: [folderId], appProperties }, blob, mimeType,
    );
    const file = await this.api<DriveFile>(
      `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=${encodeURIComponent(FILE_FIELDS)}`,
      { method: 'POST', headers: { 'Content-Type': contentType }, body },
    );
    return { action: 'created', file, sha256: hash };
  }

  /** Soft-delete: move to Drive trash (recoverable there). Never permanent. */
  async softDeleteFile(fileId: string): Promise<DriveFile> {
    return this.api<DriveFile>(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true }),
      },
    );
  }

  async restoreFile(fileId: string): Promise<DriveFile> {
    return this.api<DriveFile>(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: false }),
      },
    );
  }

  /**
   * Push a set of files into the sync folder. Per-item failures are collected
   * in `errors` and the rest still sync. With softDeleteMissing, app files in
   * the folder whose syncKey is absent from `items` are trashed (soft-delete).
   */
  async syncFiles(
    items: DriveSyncItem[],
    opts: { softDeleteMissing?: boolean } = {},
  ): Promise<DriveSyncReport> {
    const report: DriveSyncReport = {
      created: 0, updated: 0, skippedUnchanged: 0, trashed: 0, errors: [], results: [],
    };
    const folder = await this.ensureFolder();
    for (const item of items) {
      try {
        const result = await this.uploadFile({ ...item, folderId: folder.id });
        report.results.push(result);
        if (result.action === 'created') report.created++;
        else if (result.action === 'updated') report.updated++;
        else report.skippedUnchanged++;
      } catch (e) {
        report.errors.push({
          syncKey: item.syncKey,
          message: e instanceof Error ? e.message : String(e),
        });
      }
    }
    if (opts.softDeleteMissing) {
      const keep = new Set(items.map((i) => sanitizeSyncKey(i.syncKey)));
      const remote = await this.listFiles({ folderId: folder.id });
      for (const file of remote) {
        const key = file.appProperties?.slateSyncKey;
        if (key && !keep.has(key)) {
          try {
            await this.softDeleteFile(file.id);
            report.trashed++;
          } catch (e) {
            report.errors.push({
              syncKey: key,
              message: `soft-delete failed: ${e instanceof Error ? e.message : String(e)}`,
            });
          }
        }
      }
    }
    return report;
  }

  /**
   * Upload the full workspace backup ZIP (existing pdfEngine export).
   * Default is one rolling file (stable syncKey, updated in place);
   * keepDatedCopies gives each day its own file instead.
   */
  async syncWorkspaceBackup(
    opts: { keepDatedCopies?: boolean } = {},
  ): Promise<DriveUploadResult & { fileName: string; sizeBytes: number }> {
    if (!this.isConfigured()) throw new DriveSyncError('not-configured', this.status().message);
    const { blob, fileName } = await createWorkspaceBackupZip();
    const result = await this.uploadFile({
      syncKey: opts.keepDatedCopies
        ? `slate-workspace-backup-${todayDateKey()}`
        : 'slate-workspace-backup',
      name: fileName,
      data: blob,
      mimeType: 'application/zip',
    });
    return { ...result, fileName, sizeBytes: blob.size };
  }
}

/* ================= Auto backup (24h) ================= */

export const AUTO_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const AUTO_BACKUP_LAST_RUN_KEY = 'slate_auto_backup_last_run_v1';

export type AutoBackupDestination = 'workspace' | 'download' | 'drive';

export type AutoBackupStatus =
  | 'disabled'
  | 'not-due'
  | 'already-running'
  | 'download-started'
  | 'saved-to-workspace'
  | 'uploaded-to-drive'
  | 'skipped-unchanged-drive'
  | 'waiting-wifi'
  | 'offline'
  | 'needs-sign-in'
  | 'not-configured'
  | 'failed';

export interface AutoBackupResult {
  status: AutoBackupStatus;
  message: string;
  destination?: AutoBackupDestination;
  fileName?: string;
  sizeBytes?: number;
  sha256?: string;
  lastRunAt: number | null;
  nextDueAt: number | null;
  /** Cloud runs only: see NetworkState.wifiVerified. */
  wifiVerified?: boolean | null;
  error?: string;
}

export interface AutoBackupOptions {
  /** Default 'workspace' with download fallback (see fallbackToDownload). */
  destination?: AutoBackupDestination;
  /** Required when destination is 'drive'. */
  drive?: DriveSyncManager;
  /** Default: settings.autoBackupEnabled. */
  enabled?: boolean;
  /** Default: settings.wifiOnlyCloudSync (true unless turned off). Cloud only. */
  wifiOnly?: boolean;
  /** When the workspace folder is not connected in this session, download instead. Default true. */
  fallbackToDownload?: boolean;
  keepDatedDriveCopies?: boolean;
}

/** Shared backup-zip creation via the existing pdfEngine export (lazy: pdfjs is heavy). */
async function createWorkspaceBackupZip(): Promise<{ blob: Blob; fileName: string }> {
  const { exportFullWorkspaceBackupZip } = await import('./pdfEngine');
  const blob = await exportFullWorkspaceBackupZip();
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  return { blob, fileName: `slate_backup_${todayDateKey()}_${hhmm}.zip` };
}

export class AutoBackupManager {
  private readonly opts: AutoBackupOptions;
  private running: Promise<AutoBackupResult> | null = null;
  private timer: number | null = null;

  constructor(opts: AutoBackupOptions = {}) {
    this.opts = opts;
  }

  private isEnabled(): boolean {
    return this.opts.enabled ?? loadSettings().autoBackupEnabled ?? false;
  }

  private isWifiOnly(): boolean {
    return this.opts.wifiOnly ?? loadSettings().wifiOnlyCloudSync ?? true;
  }

  lastRunAt(): number | null {
    try {
      const raw = Number(localStorage.getItem(AUTO_BACKUP_LAST_RUN_KEY));
      return Number.isFinite(raw) && raw > 0 ? raw : null;
    } catch {
      return null;
    }
  }

  nextDueAt(): number | null {
    const last = this.lastRunAt();
    return last === null ? null : last + AUTO_BACKUP_INTERVAL_MS;
  }

  isDue(now = Date.now()): boolean {
    const last = this.lastRunAt();
    return last === null || now - last >= AUTO_BACKUP_INTERVAL_MS;
  }

  getState(): {
    enabled: boolean;
    wifiOnly: boolean;
    destination: AutoBackupDestination;
    lastRunAt: number | null;
    nextDueAt: number | null;
    due: boolean;
    running: boolean;
    network: NetworkState;
  } {
    return {
      enabled: this.isEnabled(),
      wifiOnly: this.isWifiOnly(),
      destination: this.opts.destination ?? 'workspace',
      lastRunAt: this.lastRunAt(),
      nextDueAt: this.nextDueAt(),
      due: this.isDue(),
      running: !!this.running,
      network: getNetworkState(),
    };
  }

  private result(
    status: AutoBackupStatus,
    message: string,
    extra: Partial<AutoBackupResult> = {},
  ): AutoBackupResult {
    return { status, message, lastRunAt: this.lastRunAt(), nextDueAt: this.nextDueAt(), ...extra };
  }

  private markRun(): void {
    try { localStorage.setItem(AUTO_BACKUP_LAST_RUN_KEY, String(Date.now())); } catch { /* quota */ }
  }

  /**
   * App-start check: runs only when enabled AND at least 24h since the last
   * successful backup. Non-interactive by default — a Drive destination that
   * needs sign-in reports 'needs-sign-in' instead of popping a login window
   * unprompted. Never throws; inspect result.status.
   */
  async checkOnStart(opts: { interactive?: boolean } = {}): Promise<AutoBackupResult> {
    if (!this.isEnabled()) {
      return this.result('disabled', 'Auto backup is off (Settings → auto backup).');
    }
    if (!this.isDue()) {
      const next = this.nextDueAt();
      return this.result(
        'not-due',
        `Last backup was less than 24 hours ago${next ? `; next due ${new Date(next).toLocaleString()}` : ''}.`,
      );
    }
    return this.run({ interactive: opts.interactive ?? false });
  }

  /**
   * Run a backup now. force=true bypasses the enabled/24h gates (manual
   * "Back up now"). lastRunAt is stamped ONLY on a delivered backup
   * (workspace write confirmed, Drive upload/skip confirmed, or a download
   * actually started), so blocked/failed runs retry on the next start.
   */
  run(opts: { force?: boolean; interactive?: boolean } = {}): Promise<AutoBackupResult> {
    if (this.running) {
      return Promise.resolve(this.result('already-running', 'A backup is already in progress.'));
    }
    if (!opts.force) {
      if (!this.isEnabled()) {
        return Promise.resolve(this.result('disabled', 'Auto backup is off (Settings → auto backup).'));
      }
      if (!this.isDue()) {
        return Promise.resolve(this.result('not-due', 'Last backup was less than 24 hours ago.'));
      }
    }
    this.running = this.execute(opts.interactive ?? true)
      .catch((e): AutoBackupResult => this.result('failed', 'Backup failed.', {
        error: e instanceof Error ? e.message : String(e),
      }))
      .finally(() => { this.running = null; });
    return this.running;
  }

  private async execute(interactive: boolean): Promise<AutoBackupResult> {
    const destination = this.opts.destination ?? 'workspace';

    if (destination === 'drive') {
      const drive = this.opts.drive;
      if (!drive || !drive.isConfigured()) {
        return this.result(
          'not-configured',
          'Cloud backup is not configured: add a Google OAuth client ID first (DriveSyncManager.setClientId). Nothing was uploaded.',
          { destination },
        );
      }
      const network = getNetworkState();
      if (!network.online) {
        return this.result('offline', 'Offline — cloud backup will retry on the next app start.', {
          destination, wifiVerified: network.wifiVerified,
        });
      }
      if (this.isWifiOnly() && network.wifiVerified === false) {
        return this.result(
          'waiting-wifi',
          'Wi-Fi-only cloud backup is on and this connection looks metered/cellular — waiting for Wi-Fi.',
          { destination, wifiVerified: false },
        );
      }
      if (!drive.isSignedIn()) {
        if (!interactive) {
          return this.result(
            'needs-sign-in',
            'Google Drive sign-in needed before cloud backup can run.',
            { destination, wifiVerified: network.wifiVerified },
          );
        }
        await drive.signIn('');
      }
      const uploaded = await drive.syncWorkspaceBackup({
        keepDatedCopies: this.opts.keepDatedDriveCopies,
      });
      this.markRun();
      return this.result(
        uploaded.action === 'skipped-unchanged' ? 'skipped-unchanged-drive' : 'uploaded-to-drive',
        uploaded.action === 'skipped-unchanged'
          ? 'Drive already holds an identical backup — upload skipped.'
          : `Backup ${uploaded.action === 'created' ? 'uploaded to' : 'updated in'} Google Drive (${drive.status().folderName}).`,
        {
          destination,
          fileName: uploaded.fileName,
          sizeBytes: uploaded.sizeBytes,
          sha256: uploaded.sha256,
          wifiVerified: network.wifiVerified,
        },
      );
    }

    const { blob, fileName } = await createWorkspaceBackupZip();
    const hash = await sha256Hex(blob);

    if (destination === 'workspace') {
      const info = workspaceFolderInfo();
      const written = info.connected ? await writeWorkspaceFile(fileName, blob) : false;
      if (written) {
        this.markRun();
        return this.result('saved-to-workspace', `Backup saved to workspace folder "${info.name}".`, {
          destination, fileName, sizeBytes: blob.size, sha256: hash,
        });
      }
      if (this.opts.fallbackToDownload === false) {
        return this.result(
          'failed',
          'Workspace folder is not connected in this session, so the backup was not saved. Connect it in Settings or enable download fallback.',
          { destination, fileName, sizeBytes: blob.size, sha256: hash },
        );
      }
      downloadBlob(blob, fileName);
      this.markRun();
      return this.result(
        'download-started',
        'Workspace folder is not connected in this session, so the backup was downloaded instead. Keep the downloaded file somewhere safe.',
        { destination: 'download', fileName, sizeBytes: blob.size, sha256: hash },
      );
    }

    downloadBlob(blob, fileName);
    this.markRun();
    return this.result(
      'download-started',
      'Backup download started. The browser cannot confirm the file was kept — check your downloads.',
      { destination, fileName, sizeBytes: blob.size, sha256: hash },
    );
  }

  /**
   * Check now, then re-check hourly while the app stays open (the 24h gate
   * inside checkOnStart decides whether anything actually runs).
   * Returns a stop function.
   */
  start(): () => void {
    if (this.timer !== null) return () => this.stop();
    void this.checkOnStart();
    this.timer = window.setInterval(() => { void this.checkOnStart(); }, 60 * 60 * 1000);
    return () => this.stop();
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

/* ================= Reminder re-arm (DocumentReminderWorker parity) ================= */

let remindersArmedThisSession = false;

/**
 * Re-arm persisted document reminders on app start, delegating to the
 * existing db.rearmReminders() (native bridge when present, web timers
 * otherwise) instead of duplicating its logic.
 *
 * Guarded per session: db.scheduleReminder replaces the timer-map entry
 * without clearing the old timeout, so arming twice would double-fire web
 * notifications. AppContext currently calls db.rearmReminders() directly on
 * mount — switch that call to this helper (or keep db's), never both.
 * Past-due reminders are counted and reported, not silently dropped here;
 * db's web path simply does not schedule them.
 */
export function rearmDocumentReminders(
  opts: { force?: boolean } = {},
): { armed: boolean; alreadyArmed: boolean; total: number; future: number; pastDue: number } {
  const reminders = loadReminders();
  const now = Date.now();
  const future = reminders.filter((r) => r.atMs > now).length;
  const counts = { total: reminders.length, future, pastDue: reminders.length - future };
  if (remindersArmedThisSession && !opts.force) {
    return { armed: false, alreadyArmed: true, ...counts };
  }
  rearmReminders();
  remindersArmedThisSession = true;
  return { armed: true, alreadyArmed: false, ...counts };
}
