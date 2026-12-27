import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertRecord,
  AppSettings,
  CredentialExposureRecord,
  DemoUser,
  FeedItem,
  FileAnalysisReport,
  InvestigationNote,
  InvestigationRecord,
  InvestigationStatus,
  OrganizationRecord,
  SafeUser,
  ThreatRecord,
  VulnerabilityRecord,
  WorkspaceData,
} from '../types';
import {
  buildDemoAlerts,
  DEMO_CREDENTIALS,
  DEMO_FEED_ITEMS,
  DEMO_INVESTIGATIONS,
  DEMO_ORGANIZATIONS,
  DEMO_THREATS,
  DEMO_VULNERABILITIES,
} from '../data/demoDataset';
import {
  clearActiveSession,
  createAlertFromThreat,
  createEmptyWorkspace,
  deduplicateById,
  findUserByEmail,
  getActiveSessionUserId,
  isRecordWithId,
  loadUsers,
  loadWorkspace,
  removeDemoRecords,
  saveUsers,
  saveWorkspace,
  setActiveSessionUserId,
  toSafeUser,
} from '../services/storageService';
import {
  generateId,
  generateSalt,
  hashPasswordDemo,
  safeEqual,
} from '../utils/security';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  user: SafeUser | null;
  isAuthReady: boolean;
  workspace: WorkspaceData;
  toasts: ToastMessage[];
  unreadAlertsCount: number;
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Auth (Local Demo)
  login: (email: string, password: string, remember: boolean) => Promise<{ ok: boolean; error?: string }>;
  register: (payload: {
    fullName: string;
    email: string;
    organization: string;
    role: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  resetDemoPassword: (email: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (updates: { fullName: string; organization: string; role: string }) => void;
  logout: () => void;

  // Demo data & storage management
  loadDemoData: () => void;
  clearDemoData: () => void;
  resetApplicationData: () => void;
  importWorkspaceBackup: (rawJson: string) => { ok: boolean; error?: string };

  // Threats
  addThreat: (threat: Omit<ThreatRecord, 'id' | 'createdAt' | 'updatedAt'>) => ThreatRecord;
  updateThreat: (id: string, updates: Partial<ThreatRecord>) => void;
  deleteThreat: (id: string) => void;
  bulkImportThreats: (
    items: Omit<ThreatRecord, 'id' | 'createdAt' | 'updatedAt'>[],
    sourceLabel: string
  ) => number;

  // Organizations
  addOrganization: (org: Omit<OrganizationRecord, 'id' | 'createdAt'>) => void;
  updateOrganization: (id: string, updates: Partial<OrganizationRecord>) => void;
  deleteOrganization: (id: string) => void;

  // Credentials
  addCredentialExposure: (record: Omit<CredentialExposureRecord, 'id' | 'createdAt'>) => { ok: boolean; duplicate?: boolean };
  updateCredentialStatus: (id: string, status: InvestigationStatus) => void;
  deleteCredentialExposure: (id: string) => void;
  bulkImportCredentials: (records: Omit<CredentialExposureRecord, 'id' | 'createdAt'>[]) => { added: number; duplicates: number };

  // Vulnerabilities
  addVulnerability: (vuln: Omit<VulnerabilityRecord, 'id' | 'createdAt'>) => void;
  toggleVulnerabilityInvestigated: (id: string) => void;
  deleteVulnerability: (id: string) => void;

  // Alerts
  markAlertRead: (id: string) => void;
  markAllAlertsRead: () => void;
  toggleAlertResolved: (id: string) => void;
  deleteAlert: (id: string) => void;
  createManualAlert: (alert: Omit<AlertRecord, 'id' | 'timestamp' | 'isRead' | 'isResolved'>) => void;

  // Investigations
  addInvestigation: (payload: Omit<InvestigationRecord, 'id' | 'createdAt' | 'updatedAt' | 'notes' | 'history'>) => InvestigationRecord;
  updateInvestigation: (id: string, updates: Partial<Pick<InvestigationRecord, 'title' | 'priority' | 'status' | 'assignee' | 'findings'>>) => void;
  addInvestigationNote: (id: string, content: string) => void;
  deleteInvestigation: (id: string) => void;

  // Feed & Analysis history
  addFeedItem: (item: Omit<FeedItem, 'id'>) => void;
  addAnalysisReport: (report: FileAnalysisReport) => void;
  deleteAnalysisReport: (id: string) => void;

  // Settings
  updateSettings: (updates: Partial<AppSettings>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceData>(createEmptyWorkspace);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const workspaceRef = useRef<WorkspaceData>(workspace);
  const storageWarnedRef = useRef(false);

  // Keep ref synchronized for deterministic synchronous duplicate checks
  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('TST');
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hydrate active demo session on boot
  useEffect(() => {
    const activeId = getActiveSessionUserId();
    if (activeId) {
      const users = loadUsers();
      const matched = users.find((u) => u.id === activeId);
      if (matched) {
        const loaded = loadWorkspace(matched.id);
        setUser(toSafeUser(matched));
        setWorkspace(loaded);
        workspaceRef.current = loaded;
      } else {
        clearActiveSession();
      }
    }
    setIsAuthReady(true);
  }, []);

  // Persist workspace whenever it changes for the logged-in user
  useEffect(() => {
    if (user && isAuthReady) {
      const ok = saveWorkspace(user.id, workspace);
      if (!ok && !storageWarnedRef.current) {
        storageWarnedRef.current = true;
        notify(
          'Browser storage limit reached or unavailable. Recent changes may not persist after reload.',
          'error'
        );
      } else if (ok) {
        storageWarnedRef.current = false;
      }
    }
  }, [user, workspace, isAuthReady, notify]);

  // Apply light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (workspace.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [workspace.settings.theme]);

  const unreadAlertsCount = useMemo(
    () => workspace.alerts.filter((a) => !a.isRead && !a.isResolved).length,
    [workspace.alerts]
  );

  const register: AppContextValue['register'] = useCallback(async (payload) => {
    const email = payload.email.trim().toLowerCase();
    if (findUserByEmail(email)) {
      return { ok: false, error: 'An account with this email already exists in local storage.' };
    }
    const salt = generateSalt();
    const passwordHash = await hashPasswordDemo(payload.password, salt);
    const newUser: DemoUser = {
      id: generateId('USR'),
      fullName: payload.fullName.trim(),
      email,
      organization: payload.organization.trim() || 'Academic Demo Workspace',
      role: payload.role.trim() || 'Security Analyst',
      passwordHash,
      salt,
      createdAt: new Date().toISOString(),
    };
    const users = loadUsers();
    const saved = saveUsers([...users, newUser]);
    if (!saved) {
      return {
        ok: false,
        error: 'Unable to save demo account because browser local storage is disabled or full.',
      };
    }
    setActiveSessionUserId(newUser.id, false);
    const initialWorkspace = createEmptyWorkspace();
    initialWorkspace.settings.defaultOrganization = newUser.organization;
    saveWorkspace(newUser.id, initialWorkspace);
    workspaceRef.current = initialWorkspace;
    setUser(toSafeUser(newUser));
    setWorkspace(initialWorkspace);
    notify('Demo account created. Initial dashboard starts at zero.', 'success');
    return { ok: true };
  }, [notify]);

  const login: AppContextValue['login'] = useCallback(async (email, password, remember) => {
    const existing = findUserByEmail(email);
    if (!existing) {
      return { ok: false, error: 'No local demo account found for that email address.' };
    }
    const candidateHash = await hashPasswordDemo(password, existing.salt);
    if (!safeEqual(candidateHash, existing.passwordHash)) {
      return { ok: false, error: 'Incorrect password for this local demo account.' };
    }
    setActiveSessionUserId(existing.id, remember);
    const loaded = loadWorkspace(existing.id);
    workspaceRef.current = loaded;
    setUser(toSafeUser(existing));
    setWorkspace(loaded);
    notify(`Welcome back, ${existing.fullName}.`, 'success');
    return { ok: true };
  }, [notify]);

  const resetDemoPassword: AppContextValue['resetDemoPassword'] = useCallback(async (email, newPassword) => {
    const users = loadUsers();
    const index = users.findIndex((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (index === -1) {
      return { ok: false, error: 'No local demo account found for that email address.' };
    }
    const salt = generateSalt();
    const passwordHash = await hashPasswordDemo(newPassword, salt);
    users[index] = { ...users[index], salt, passwordHash };
    if (!saveUsers(users)) {
      return { ok: false, error: 'Unable to update password in browser storage.' };
    }
    notify('Local demo password updated securely (hashed).', 'success');
    return { ok: true };
  }, [notify]);

  const updateProfile: AppContextValue['updateProfile'] = useCallback((updates) => {
    if (!user) return;
    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx !== -1) {
      users[idx] = {
        ...users[idx],
        fullName: updates.fullName.trim() || users[idx].fullName,
        organization: updates.organization.trim() || users[idx].organization,
        role: updates.role.trim() || users[idx].role,
      };
      if (saveUsers(users)) {
        setUser(toSafeUser(users[idx]));
        notify('Profile updated.', 'success');
      } else {
        notify('Unable to persist profile update in browser storage.', 'error');
      }
    }
  }, [user, notify]);

  const logout = useCallback(() => {
    clearActiveSession();
    const empty = createEmptyWorkspace();
    workspaceRef.current = empty;
    setUser(null);
    setWorkspace(empty);
  }, []);

  const loadDemoData = useCallback(() => {
    setWorkspace((prev) => {
      const threats = deduplicateById([...DEMO_THREATS, ...prev.threats]);
      const organizations = deduplicateById([...DEMO_ORGANIZATIONS, ...prev.organizations]);
      const credentials = deduplicateById([...DEMO_CREDENTIALS, ...prev.credentials]);
      const vulnerabilities = deduplicateById([...DEMO_VULNERABILITIES, ...prev.vulnerabilities]);
      const investigations = deduplicateById([...DEMO_INVESTIGATIONS, ...prev.investigations]);
      const feedItems = deduplicateById([...DEMO_FEED_ITEMS, ...prev.feedItems]);
      const demoAlerts = buildDemoAlerts(DEMO_THREATS);
      const alerts = deduplicateById([...demoAlerts, ...prev.alerts]);
      const next = {
        ...prev,
        threats,
        organizations,
        credentials,
        vulnerabilities,
        investigations,
        feedItems,
        alerts,
        demoDataLoaded: true,
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Simulated educational dataset loaded (25 threat reports, 4 orgs, 5 example CVEs).', 'success');
  }, [notify]);

  const clearDemoData = useCallback(() => {
    setWorkspace((prev) => {
      const next = removeDemoRecords(prev);
      workspaceRef.current = next;
      return next;
    });
    notify('Demo records removed. Your custom records were preserved.', 'info');
  }, [notify]);

  const resetApplicationData = useCallback(() => {
    setWorkspace((prev) => {
      const next = {
        ...createEmptyWorkspace(),
        settings: { ...prev.settings },
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Workspace records have been reset to zero.', 'info');
  }, [notify]);

  const importWorkspaceBackup: AppContextValue['importWorkspaceBackup'] = useCallback((rawJson) => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<WorkspaceData>;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return { ok: false, error: 'Backup JSON must be an object matching workspace format.' };
      }

      const validCollection = <T extends { id: string }>(
        arr: unknown,
        fallback: T[],
        requiredStringKey?: keyof T
      ): T[] => {
        if (!Array.isArray(arr)) return fallback;
        return deduplicateById(
          arr.filter((item): item is T => {
            if (!isRecordWithId(item)) return false;
            if (requiredStringKey) {
              const val = (item as Record<string, unknown>)[requiredStringKey as string];
              return typeof val === 'string' && val.trim().length > 0;
            }
            return true;
          })
        );
      };

      setWorkspace((prev) => {
        const next: WorkspaceData = {
          threats: validCollection<ThreatRecord>(parsed.threats, prev.threats, 'title'),
          organizations: validCollection<OrganizationRecord>(parsed.organizations, prev.organizations, 'name'),
          credentials: validCollection<CredentialExposureRecord>(parsed.credentials, prev.credentials, 'maskedEmail'),
          vulnerabilities: validCollection<VulnerabilityRecord>(parsed.vulnerabilities, prev.vulnerabilities, 'cveId'),
          alerts: validCollection<AlertRecord>(parsed.alerts, prev.alerts, 'title'),
          investigations: validCollection<InvestigationRecord>(parsed.investigations, prev.investigations, 'title'),
          feedItems: validCollection<FeedItem>(parsed.feedItems, prev.feedItems, 'headline'),
          analysisHistory: validCollection<FileAnalysisReport>(parsed.analysisHistory, prev.analysisHistory, 'fileName'),
          settings:
            typeof parsed.settings === 'object' && parsed.settings !== null
              ? {
                  ...prev.settings,
                  ...parsed.settings,
                  theme:
                    parsed.settings.theme === 'light' || parsed.settings.theme === 'dark'
                      ? parsed.settings.theme
                      : prev.settings.theme,
                }
              : prev.settings,
          demoDataLoaded: Boolean(parsed.demoDataLoaded),
        };
        workspaceRef.current = next;
        return next;
      });
      notify('Workspace backup imported and validated successfully.', 'success');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Invalid JSON backup file.' };
    }
  }, [notify]);

  // Threats CRUD + Automatic Alert Generation
  const addThreat: AppContextValue['addThreat'] = useCallback((payload) => {
    const now = new Date().toISOString();
    const record: ThreatRecord = {
      ...payload,
      id: generateId('THR'),
      createdAt: now,
      updatedAt: now,
    };
    setWorkspace((prev) => {
      const shouldAlert =
        (record.severity === 'Critical' && prev.settings.criticalAlertNotifications) ||
        (record.severity === 'High' && prev.settings.highAlertNotifications);
      const alerts = shouldAlert
        ? [
            createAlertFromThreat({
              id: generateId('ALT'),
              threatId: record.id,
              title: record.title,
              severity: record.severity,
              organization: record.organization,
              source: record.source,
            }),
            ...prev.alerts,
          ]
        : prev.alerts;
      const next = {
        ...prev,
        threats: [record, ...prev.threats],
        alerts,
      };
      workspaceRef.current = next;
      return next;
    });
    notify(`Threat ${record.id} added to monitoring.`, 'success');
    return record;
  }, [notify]);

  const updateThreat = useCallback((id: string, updates: Partial<ThreatRecord>) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        threats: prev.threats.map((item) =>
          item.id === id
            ? { ...item, ...updates, updatedAt: new Date().toISOString() }
            : item
        ),
      };
      workspaceRef.current = next;
      return next;
    });
    notify(`Threat ${id} updated.`, 'success');
  }, [notify]);

  const deleteThreat = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        threats: prev.threats.filter((t) => t.id !== id),
        alerts: prev.alerts.filter((a) => a.threatId !== id),
      };
      workspaceRef.current = next;
      return next;
    });
    notify(`Threat ${id} removed.`, 'info');
  }, [notify]);

  const bulkImportThreats: AppContextValue['bulkImportThreats'] = useCallback((items, sourceLabel) => {
    const now = new Date().toISOString();
    const created: ThreatRecord[] = items.map((item) => ({
      ...item,
      id: generateId('THR'),
      createdAt: now,
      updatedAt: now,
    }));
    setWorkspace((prev) => {
      const newAlerts: AlertRecord[] = prev.settings.autoAlertOnImport
        ? created
            .filter((t) => t.severity === 'Critical' || t.severity === 'High')
            .slice(0, 10)
            .map((t) =>
              createAlertFromThreat({
                id: generateId('ALT'),
                threatId: t.id,
                title: t.title,
                severity: t.severity,
                organization: t.organization,
                source: sourceLabel,
              })
            )
        : [];
      const next = {
        ...prev,
        threats: [...created, ...prev.threats],
        alerts: [...newAlerts, ...prev.alerts],
      };
      workspaceRef.current = next;
      return next;
    });
    notify(`Imported ${created.length} threat record(s) from ${sourceLabel}.`, 'success');
    return created.length;
  }, [notify]);

  // Organizations CRUD
  const addOrganization = useCallback((payload: Omit<OrganizationRecord, 'id' | 'createdAt'>) => {
    const org: OrganizationRecord = {
      ...payload,
      id: generateId('ORG'),
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => {
      const next = { ...prev, organizations: [org, ...prev.organizations] };
      workspaceRef.current = next;
      return next;
    });
    notify(`Organization "${org.name}" added to monitoring.`, 'success');
  }, [notify]);

  const updateOrganization = useCallback((id: string, updates: Partial<OrganizationRecord>) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        organizations: prev.organizations.map((org) =>
          org.id === id ? { ...org, ...updates } : org
        ),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Organization updated.', 'success');
  }, [notify]);

  const deleteOrganization = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        organizations: prev.organizations.filter((o) => o.id !== id),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Organization removed from monitoring.', 'info');
  }, [notify]);

  // Credential Exposure Monitor (deterministic duplicate check using ref)
  const addCredentialExposure: AppContextValue['addCredentialExposure'] = useCallback((payload) => {
    const exists = workspaceRef.current.credentials.some(
      (c) =>
        c.maskedEmail.toLowerCase() === payload.maskedEmail.toLowerCase() &&
        c.exposureSource.toLowerCase() === payload.exposureSource.toLowerCase()
    );
    if (exists) {
      notify('Duplicate credential exposure indicator skipped.', 'info');
      return { ok: false, duplicate: true };
    }
    const record: CredentialExposureRecord = {
      ...payload,
      id: generateId('CRD'),
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => {
      const next = { ...prev, credentials: [record, ...prev.credentials] };
      workspaceRef.current = next;
      return next;
    });
    notify('Masked credential indicator recorded.', 'success');
    return { ok: true };
  }, [notify]);

  const updateCredentialStatus = useCallback((id: string, status: InvestigationStatus) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        credentials: prev.credentials.map((c) => (c.id === id ? { ...c, status } : c)),
      };
      workspaceRef.current = next;
      return next;
    });
  }, []);

  const deleteCredentialExposure = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        credentials: prev.credentials.filter((c) => c.id !== id),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Exposure indicator removed.', 'info');
  }, [notify]);

  const bulkImportCredentials: AppContextValue['bulkImportCredentials'] = useCallback((records) => {
    const existingKeys = new Set(
      workspaceRef.current.credentials.map(
        (c) => `${c.maskedEmail.toLowerCase()}|${c.domain.toLowerCase()}`
      )
    );
    const fresh: CredentialExposureRecord[] = [];
    let duplicates = 0;

    for (const r of records) {
      const key = `${r.maskedEmail.toLowerCase()}|${r.domain.toLowerCase()}`;
      if (existingKeys.has(key)) {
        duplicates += 1;
        continue;
      }
      existingKeys.add(key);
      fresh.push({
        ...r,
        id: generateId('CRD'),
        createdAt: new Date().toISOString(),
      });
    }

    if (fresh.length > 0) {
      setWorkspace((prev) => {
        const next = { ...prev, credentials: [...fresh, ...prev.credentials] };
        workspaceRef.current = next;
        return next;
      });
    }
    return { added: fresh.length, duplicates };
  }, []);

  // Vulnerabilities
  const addVulnerability = useCallback((payload: Omit<VulnerabilityRecord, 'id' | 'createdAt'>) => {
    const record: VulnerabilityRecord = {
      ...payload,
      id: generateId('VUL'),
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => {
      const next = { ...prev, vulnerabilities: [record, ...prev.vulnerabilities] };
      workspaceRef.current = next;
      return next;
    });
    notify(`Vulnerability ${record.cveId} recorded.`, 'success');
  }, [notify]);

  const toggleVulnerabilityInvestigated = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        vulnerabilities: prev.vulnerabilities.map((v) =>
          v.id === id ? { ...v, investigated: !v.investigated } : v
        ),
      };
      workspaceRef.current = next;
      return next;
    });
  }, []);

  const deleteVulnerability = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        vulnerabilities: prev.vulnerabilities.filter((v) => v.id !== id),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Vulnerability record deleted.', 'info');
  }, [notify]);

  // Alerts
  const markAlertRead = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === id ? { ...a, isRead: true } : a)),
      };
      workspaceRef.current = next;
      return next;
    });
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        alerts: prev.alerts.map((a) => ({ ...a, isRead: true })),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('All alerts marked as read.', 'info');
  }, [notify]);

  const toggleAlertResolved = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        alerts: prev.alerts.map((a) =>
          a.id === id ? { ...a, isResolved: !a.isResolved, isRead: true } : a
        ),
      };
      workspaceRef.current = next;
      return next;
    });
  }, []);

  const deleteAlert = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        alerts: prev.alerts.filter((a) => a.id !== id),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Alert deleted.', 'info');
  }, [notify]);

  const createManualAlert = useCallback((payload: Omit<AlertRecord, 'id' | 'timestamp' | 'isRead' | 'isResolved'>) => {
    const alert: AlertRecord = {
      ...payload,
      id: generateId('ALT'),
      timestamp: new Date().toISOString(),
      isRead: false,
      isResolved: false,
    };
    setWorkspace((prev) => {
      const next = { ...prev, alerts: [alert, ...prev.alerts] };
      workspaceRef.current = next;
      return next;
    });
    notify('Alert created.', 'success');
  }, [notify]);

  // Investigations
  const addInvestigation: AppContextValue['addInvestigation'] = useCallback((payload) => {
    const now = new Date().toISOString();
    const record: InvestigationRecord = {
      ...payload,
      id: generateId('INV'),
      notes: [],
      history: [{ timestamp: now, event: `Investigation created for ${payload.threatId}` }],
      createdAt: now,
      updatedAt: now,
    };
    setWorkspace((prev) => {
      const next = { ...prev, investigations: [record, ...prev.investigations] };
      workspaceRef.current = next;
      return next;
    });
    notify(`Investigation ${record.id} opened.`, 'success');
    return record;
  }, [notify]);

  const updateInvestigation: AppContextValue['updateInvestigation'] = useCallback((id, updates) => {
    const now = new Date().toISOString();
    setWorkspace((prev) => {
      const next = {
        ...prev,
        investigations: prev.investigations.map((inv) => {
          if (inv.id !== id) return inv;
          const events = [...inv.history];
          if (updates.status && updates.status !== inv.status) {
            events.push({ timestamp: now, event: `Status changed to ${updates.status}` });
          }
          if (updates.priority && updates.priority !== inv.priority) {
            events.push({ timestamp: now, event: `Priority updated to ${updates.priority}` });
          }
          return {
            ...inv,
            ...updates,
            history: events,
            updatedAt: now,
          };
        }),
      };
      workspaceRef.current = next;
      return next;
    });
    notify(`Investigation ${id} updated.`, 'success');
  }, [notify]);

  const addInvestigationNote = useCallback((id: string, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const note: InvestigationNote = {
      id: generateId('NOTE'),
      author: user?.fullName || 'Analyst',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => {
      const next = {
        ...prev,
        investigations: prev.investigations.map((inv) =>
          inv.id === id
            ? {
                ...inv,
                notes: [...inv.notes, note],
                history: [
                  ...inv.history,
                  { timestamp: note.createdAt, event: `Note added by ${note.author}` },
                ],
                updatedAt: note.createdAt,
              }
            : inv
        ),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Note appended to investigation.', 'success');
  }, [user, notify]);

  const deleteInvestigation = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        investigations: prev.investigations.filter((i) => i.id !== id),
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Investigation deleted.', 'info');
  }, [notify]);

  // Feed & Analysis History
  const addFeedItem = useCallback((payload: Omit<FeedItem, 'id'>) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        feedItems: [{ ...payload, id: generateId('FEED') }, ...prev.feedItems],
      };
      workspaceRef.current = next;
      return next;
    });
  }, []);

  const addAnalysisReport = useCallback((report: FileAnalysisReport) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        analysisHistory: [report, ...prev.analysisHistory.slice(0, 19)],
      };
      workspaceRef.current = next;
      return next;
    });
  }, []);

  const deleteAnalysisReport = useCallback((id: string) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        analysisHistory: prev.analysisHistory.filter((r) => r.id !== id),
      };
      workspaceRef.current = next;
      return next;
    });
  }, []);

  // Settings
  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    setWorkspace((prev) => {
      const next = {
        ...prev,
        settings: { ...prev.settings, ...updates },
      };
      workspaceRef.current = next;
      return next;
    });
    notify('Settings saved.', 'success');
  }, [notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      isAuthReady,
      workspace,
      toasts,
      unreadAlertsCount,
      notify,
      dismissToast,
      login,
      register,
      resetDemoPassword,
      updateProfile,
      logout,
      loadDemoData,
      clearDemoData,
      resetApplicationData,
      importWorkspaceBackup,
      addThreat,
      updateThreat,
      deleteThreat,
      bulkImportThreats,
      addOrganization,
      updateOrganization,
      deleteOrganization,
      addCredentialExposure,
      updateCredentialStatus,
      deleteCredentialExposure,
      bulkImportCredentials,
      addVulnerability,
      toggleVulnerabilityInvestigated,
      deleteVulnerability,
      markAlertRead,
      markAllAlertsRead,
      toggleAlertResolved,
      deleteAlert,
      createManualAlert,
      addInvestigation,
      updateInvestigation,
      addInvestigationNote,
      deleteInvestigation,
      addFeedItem,
      addAnalysisReport,
      deleteAnalysisReport,
      updateSettings,
    }),
    [
      user,
      isAuthReady,
      workspace,
      toasts,
      unreadAlertsCount,
      notify,
      dismissToast,
      login,
      register,
      resetDemoPassword,
      updateProfile,
      logout,
      loadDemoData,
      clearDemoData,
      resetApplicationData,
      importWorkspaceBackup,
      addThreat,
      updateThreat,
      deleteThreat,
      bulkImportThreats,
      addOrganization,
      updateOrganization,
      deleteOrganization,
      addCredentialExposure,
      updateCredentialStatus,
      deleteCredentialExposure,
      bulkImportCredentials,
      addVulnerability,
      toggleVulnerabilityInvestigated,
      deleteVulnerability,
      markAlertRead,
      markAllAlertsRead,
      toggleAlertResolved,
      deleteAlert,
      createManualAlert,
      addInvestigation,
      updateInvestigation,
      addInvestigationNote,
      deleteInvestigation,
      addFeedItem,
      addAnalysisReport,
      deleteAnalysisReport,
      updateSettings,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
