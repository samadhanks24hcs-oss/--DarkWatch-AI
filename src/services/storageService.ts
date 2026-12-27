import {
  AlertRecord,
  AppSettings,
  DemoUser,
  SafeUser,
  WorkspaceData,
} from '../types';

const USERS_KEY = 'darkwatch_ai_users_v1';
const SESSION_KEY = 'darkwatch_ai_active_session_v1';
const WORKSPACE_PREFIX = 'darkwatch_ai_workspace_v1_';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  defaultOrganization: 'Unassigned Organization',
  criticalAlertNotifications: true,
  highAlertNotifications: true,
  autoAlertOnImport: true,
  alertRetentionDays: 90,
};

export function createEmptyWorkspace(): WorkspaceData {
  return {
    threats: [],
    organizations: [],
    credentials: [],
    vulnerabilities: [],
    alerts: [],
    investigations: [],
    feedItems: [],
    analysisHistory: [],
    settings: { ...DEFAULT_SETTINGS },
    demoDataLoaded: false,
  };
}

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeGetItem(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(storage: Storage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage access errors in restricted private browsing modes
  }
}

export function isRecordWithId(value: unknown): value is { id: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { id?: unknown }).id === 'string' &&
    (value as { id: string }).id.trim().length > 0
  );
}

export function toSafeUser(user: DemoUser): SafeUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    organization: user.organization,
    createdAt: user.createdAt,
  };
}

export function loadUsers(): DemoUser[] {
  const parsed = safeJsonParse<unknown>(safeGetItem(localStorage, USERS_KEY), []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (u): u is DemoUser =>
      isRecordWithId(u) &&
      typeof (u as DemoUser).email === 'string' &&
      typeof (u as DemoUser).passwordHash === 'string' &&
      typeof (u as DemoUser).salt === 'string'
  );
}

export function saveUsers(users: DemoUser[]): boolean {
  return safeSetItem(localStorage, USERS_KEY, JSON.stringify(users));
}

export function findUserByEmail(email: string): DemoUser | undefined {
  const normalized = email.trim().toLowerCase();
  return loadUsers().find((u) => u.email.toLowerCase() === normalized);
}

export function getActiveSessionUserId(): string | null {
  return (
    safeGetItem(sessionStorage, SESSION_KEY) || safeGetItem(localStorage, SESSION_KEY)
  );
}

export function setActiveSessionUserId(userId: string, remember: boolean): void {
  if (remember) {
    safeSetItem(localStorage, SESSION_KEY, userId);
    safeSetItem(sessionStorage, SESSION_KEY, userId);
  } else {
    safeSetItem(sessionStorage, SESSION_KEY, userId);
    safeRemoveItem(localStorage, SESSION_KEY);
  }
}

export function clearActiveSession(): void {
  safeRemoveItem(sessionStorage, SESSION_KEY);
  safeRemoveItem(localStorage, SESSION_KEY);
}

function workspaceKey(userId: string): string {
  return `${WORKSPACE_PREFIX}${userId}`;
}

export function loadWorkspace(userId: string): WorkspaceData {
  const raw = safeGetItem(localStorage, workspaceKey(userId));
  const empty = createEmptyWorkspace();
  if (!raw) return empty;
  const parsed = safeJsonParse<Partial<WorkspaceData>>(raw, empty);

  return {
    threats: Array.isArray(parsed.threats)
      ? deduplicateById(parsed.threats.filter(isRecordWithId))
      : [],
    organizations: Array.isArray(parsed.organizations)
      ? deduplicateById(parsed.organizations.filter(isRecordWithId))
      : [],
    credentials: Array.isArray(parsed.credentials)
      ? deduplicateById(parsed.credentials.filter(isRecordWithId))
      : [],
    vulnerabilities: Array.isArray(parsed.vulnerabilities)
      ? deduplicateById(parsed.vulnerabilities.filter(isRecordWithId))
      : [],
    alerts: Array.isArray(parsed.alerts)
      ? deduplicateById(parsed.alerts.filter(isRecordWithId))
      : [],
    investigations: Array.isArray(parsed.investigations)
      ? deduplicateById(parsed.investigations.filter(isRecordWithId))
      : [],
    feedItems: Array.isArray(parsed.feedItems)
      ? deduplicateById(parsed.feedItems.filter(isRecordWithId))
      : [],
    analysisHistory: Array.isArray(parsed.analysisHistory)
      ? deduplicateById(parsed.analysisHistory.filter(isRecordWithId))
      : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(typeof parsed.settings === 'object' && parsed.settings !== null
        ? parsed.settings
        : {}),
      theme: parsed.settings?.theme === 'light' ? 'light' : 'dark',
    },
    demoDataLoaded: Boolean(parsed.demoDataLoaded),
  };
}

export function saveWorkspace(userId: string, data: WorkspaceData): boolean {
  return safeSetItem(localStorage, workspaceKey(userId), JSON.stringify(data));
}

export function deduplicateById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

export function createAlertFromThreat(params: {
  id: string;
  threatId: string;
  title: string;
  severity: AlertRecord['severity'];
  organization: string;
  source: string;
  isDemo?: boolean;
}): AlertRecord {
  return {
    id: params.id,
    threatId: params.threatId,
    title: `${params.severity} Threat: ${params.title}`,
    message: `Detected for ${params.organization || 'monitored scope'} via ${params.source}. Review details and assign investigation status.`,
    severity: params.severity,
    source: params.source,
    timestamp: new Date().toISOString(),
    isRead: false,
    isResolved: false,
    isDemo: params.isDemo,
  };
}

export function removeDemoRecords(data: WorkspaceData): WorkspaceData {
  return {
    ...data,
    threats: data.threats.filter((item) => !item.isDemo),
    organizations: data.organizations.filter((item) => !item.isDemo),
    credentials: data.credentials.filter((item) => !item.isDemo),
    vulnerabilities: data.vulnerabilities.filter((item) => !item.isDemo),
    alerts: data.alerts.filter((item) => !item.isDemo),
    investigations: data.investigations.filter((item) => !item.isDemo),
    feedItems: data.feedItems.filter((item) => !item.isDemo),
    demoDataLoaded: false,
  };
}
