import React, { useEffect, useRef, useState } from 'react';
import {
  Database,
  Download,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ConfirmDialog, PageHeader } from '../components/UIPrimitives';
import { exportJsonReport } from '../services/reportService';

export const SettingsPage: React.FC = () => {
  const {
    user,
    workspace,
    updateProfile,
    updateSettings,
    clearDemoData,
    resetApplicationData,
    importWorkspaceBackup,
    loadDemoData,
    notify,
  } = useApp();

  const importRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [role, setRole] = useState(user?.role || '');
  const [defaultOrg, setDefaultOrg] = useState(workspace.settings.defaultOrganization);

  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setOrganization(user?.organization || '');
    setRole(user?.role || '');
  }, [user]);

  useEffect(() => {
    setDefaultOrg(workspace.settings.defaultOrganization);
  }, [workspace.settings.defaultOrganization]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ fullName, organization, role });
  };

  const handleSaveOrgPref = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ defaultOrganization: defaultOrg.trim() || 'Unassigned Organization' });
  };

  const handleExportBackup = () => {
    exportJsonReport(
      workspace,
      `darkwatch-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`
    );
    notify('Full workspace backup exported as JSON.', 'success');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) {
      notify('Please select a valid .json backup file.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notify('Backup file exceeds the 10 MB limit.', 'error');
      return;
    }
    try {
      const text = await file.text();
      const res = importWorkspaceBackup(text);
      if (!res.ok) notify(res.error || 'Import failed.', 'error');
    } catch {
      notify('Unable to read the selected backup file.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Data Management"
        description="Manage your local analyst profile, theme preferences, alert rules, backups, and demo dataset controls."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Profile */}
        <form onSubmit={handleSaveProfile} className="dw-surface rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold dw-text-primary">
              User Profile
            </h2>
            <p className="text-xs dw-text-muted mt-0.5">
              Local demo account ({user?.email})
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Organization
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="dw-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Role
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="dw-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB]"
          >
            Save Profile
          </button>
        </form>

        {/* Organization & Theme Preferences */}
        <div className="dw-surface rounded-xl p-5 space-y-5">
          <form onSubmit={handleSaveOrgPref} className="space-y-3">
            <div>
              <h2 className="font-display text-base font-semibold dw-text-primary">
                Organization Defaults
              </h2>
              <p className="text-xs dw-text-muted mt-0.5">
                Applied automatically when creating new threat entries or promoting feed items.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={defaultOrg}
                onChange={(e) => setDefaultOrg(e.target.value)}
                className="dw-input flex-1 rounded-lg px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90"
              >
                Save
              </button>
            </div>
          </form>

          <div className="border-t dw-divider pt-4">
            <h3 className="text-sm font-semibold dw-text-primary mb-2">Theme Preference</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'dark' })}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                  workspace.settings.theme === 'dark'
                    ? 'bg-[#3B82F6] text-white'
                    : 'dw-surface-subtle dw-text-secondary'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark SOC Theme
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'light' })}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                  workspace.settings.theme === 'light'
                    ? 'bg-[#3B82F6] text-white'
                    : 'dw-surface-subtle dw-text-secondary'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light Theme
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="dw-surface rounded-xl p-5">
        <h2 className="font-display text-base font-semibold dw-text-primary mb-1">
          Alert &amp; Notification Preferences
        </h2>
        <p className="text-xs dw-text-muted mb-4">
          Control which application events automatically trigger alerts in Alert Management.
        </p>
        <div className="space-y-3 text-sm">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="dw-text-primary">Generate alerts for Critical threat records</span>
            <input
              type="checkbox"
              checked={workspace.settings.criticalAlertNotifications}
              onChange={(e) =>
                updateSettings({ criticalAlertNotifications: e.target.checked })
              }
              className="h-4 w-4 accent-[#3B82F6]"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="dw-text-primary">Generate alerts for High threat records</span>
            <input
              type="checkbox"
              checked={workspace.settings.highAlertNotifications}
              onChange={(e) => updateSettings({ highAlertNotifications: e.target.checked })}
              className="h-4 w-4 accent-[#3B82F6]"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="dw-text-primary">Automatically alert on imported High/Critical file rows</span>
            <input
              type="checkbox"
              checked={workspace.settings.autoAlertOnImport}
              onChange={(e) => updateSettings({ autoAlertOnImport: e.target.checked })}
              className="h-4 w-4 accent-[#3B82F6]"
            />
          </label>
        </div>
      </div>

      {/* Data Management */}
      <div className="dw-surface rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold dw-text-primary">
            Data Management &amp; Backups
          </h2>
          <p className="text-xs dw-text-muted mt-0.5">
            All records stay in browser LocalStorage isolated to your current demo account.
          </p>
        </div>

        <input
          ref={importRef}
          type="file"
          accept=".json"
          onChange={handleImportBackup}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="px-4 py-2.5 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90 flex items-center justify-center gap-2"
          >
            <Download className="h-3.5 w-3.5" />
            Export Backup (JSON)
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-4 py-2.5 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90 flex items-center justify-center gap-2"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Backup (JSON)
          </button>
          {workspace.demoDataLoaded ? (
            <button
              type="button"
              onClick={() => setConfirmClearDemo(true)}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#F59E0B]/40 text-[#F59E0B] hover:bg-[#F59E0B]/10 flex items-center justify-center gap-2"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Demo Data
            </button>
          ) : (
            <button
              type="button"
              onClick={loadDemoData}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center justify-center gap-2"
            >
              <Database className="h-3.5 w-3.5" />
              Load Demo Data
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#EF4444]/40 text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center justify-center gap-2"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Application
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearDemo}
        title="Clear Simulated Demo Data?"
        description="Removes all sample educational records while keeping every threat, organization, note, and file import you created manually."
        confirmLabel="Clear Demo Data"
        destructive={false}
        onConfirm={clearDemoData}
        onCancel={() => setConfirmClearDemo(false)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset Entire Workspace?"
        description="Permanently deletes all threats, organizations, credential indicators, vulnerabilities, alerts, investigations, and analysis history for your current account. Your dashboard will return to zero."
        confirmLabel="Reset Workspace"
        onConfirm={resetApplicationData}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
