import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  SeverityLabel,
} from '../components/UIPrimitives';
import { InvestigationStatus, ThreatSeverity } from '../types';
import {
  isValidEmail,
  maskEmail,
  normalizeDomain,
  todayIsoDate,
} from '../utils/security';
import { analyzeUploadedFile } from '../services/fileAnalysisService';

const STATUSES: InvestigationStatus[] = ['Open', 'In Progress', 'Under Review', 'Resolved'];

export const CredentialsPage: React.FC = () => {
  const {
    workspace,
    addCredentialExposure,
    updateCredentialStatus,
    deleteCredentialExposure,
    bulkImportCredentials,
    loadDemoData,
    notify,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [rawEmail, setRawEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [exposureSource, setExposureSource] = useState('');
  const [severity, setSeverity] = useState<ThreatSeverity>('High');
  const [detectionDate, setDetectionDate] = useState(todayIsoDate());
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.credentials.filter((item) => {
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (q) {
        return `${item.maskedEmail} ${item.domain} ${item.organization} ${item.exposureSource}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [workspace.credentials, search, severityFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isValidEmail(rawEmail)) {
      setError('Please enter a valid email address. It will be masked immediately before saving.');
      return;
    }
    const masked = maskEmail(rawEmail);
    const domain = normalizeDomain(rawEmail.split('@')[1] || '');
    const res = addCredentialExposure({
      maskedEmail: masked,
      domain,
      organization: organization.trim() || 'Unassigned Organization',
      exposureSource: exposureSource.trim() || 'Manual Notification Report',
      exposedFields: ['email'],
      severity,
      detectionDate,
      status: 'Open',
      sourceClassification: 'User-Imported Report',
      isDemo: false,
    });
    if (res.ok) {
      setRawEmail('');
      setOrganization('');
      setExposureSource('');
      setModalOpen(false);
    } else {
      setError('This masked indicator and source already exist (duplicate blocked).');
    }
  };

  const handleImportDataset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await analyzeUploadedFile(file, workspace.organizations);
    e.target.value = '';
    if (!result.ok) {
      notify(result.error, 'error');
      return;
    }
    const candidates = result.report.items
      .filter((item) => Boolean(item.maskedEmail))
      .map((item) => ({
        maskedEmail: item.maskedEmail!,
        domain: item.domain,
        organization: item.organization,
        exposureSource: item.source,
        exposedFields: ['email'],
        severity: item.severity,
        detectionDate: item.detectionDate,
        status: 'Open' as InvestigationStatus,
        sourceClassification: 'User-Imported Report' as const,
        isDemo: false,
      }));
    if (candidates.length === 0) {
      notify('No email indicators were detected in the uploaded dataset.', 'info');
      return;
    }
    const { added, duplicates } = bulkImportCredentials(candidates);
    notify(
      `Imported ${added} masked email indicator(s). ${duplicates} duplicate(s) skipped. Passwords/tokens stripped.`,
      'success'
    );
  };

  return (
    <div>
      <PageHeader
        title="Credential Exposure Monitor"
        description="Track reported email-domain exposure indicators with automatic local-part masking and duplicate detection."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt"
              onChange={handleImportDataset}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Dataset
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setModalOpen(true);
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Indicator
            </button>
          </>
        }
      />

      {/* Mandatory Security & Ownership Warning */}
      <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 mb-5 flex items-start gap-3 text-xs leading-relaxed">
        <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <span className="dw-text-primary">
          <strong>Important Notice:</strong> DarkWatch AI identifies reported exposure
          indicators only and does <strong>not</strong> independently verify ownership of
          accounts. Actual passwords, authentication tokens, and private secrets are
          never stored, processed, or displayed. All addresses are masked (e.g.,{' '}
          <span className="font-mono">s******@example.com</span>).
        </span>
      </div>

      {/* Filters */}
      <div className="dw-surface rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 dw-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search masked email, domain, organization, or source..."
            className="dw-input w-full rounded-lg pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="dw-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="All">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      {workspace.credentials.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="No credential exposure indicators recorded"
          description="Import an authorized exposure notification dataset (CSV, JSON, TXT), add an indicator manually, or load the simulated educational dataset."
          action={
            <button
              type="button"
              onClick={loadDemoData}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB]"
            >
              Load Demo Data
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching credential indicators"
          description="Try clearing or adjusting your search query or severity filter."
        />
      ) : (
        <div className="dw-surface rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b dw-divider text-[11px] font-semibold dw-text-muted">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Masked Email Indicator</th>
                  <th className="py-3 px-4">Organization</th>
                  <th className="py-3 px-4">Exposure Source</th>
                  <th className="py-3 px-4">Reported Fields</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y dw-divider text-[13px]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-500/5 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs dw-text-secondary whitespace-nowrap">
                      {item.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold dw-text-primary whitespace-nowrap">
                      {item.maskedEmail}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <div className="dw-text-primary font-medium">{item.organization}</div>
                      <div className="text-[11px] font-mono dw-text-muted">{item.domain}</div>
                    </td>
                    <td className="py-3 px-4 text-xs dw-text-secondary">
                      <div>{item.exposureSource}</div>
                      <div className="text-[11px] dw-text-muted">
                        {item.sourceClassification}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono dw-text-secondary">
                      {item.exposedFields.join(', ')}
                    </td>
                    <td className="py-3 px-4">
                      <SeverityLabel severity={item.severity} />
                    </td>
                    <td className="py-3 px-4 font-mono text-xs dw-text-secondary whitespace-nowrap tabular-nums">
                      {item.detectionDate}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          updateCredentialStatus(
                            item.id,
                            e.target.value as InvestigationStatus
                          )
                        }
                        className="dw-input rounded-md px-2 py-1 text-xs"
                      >
                        {STATUSES.map((st) => (
                          <option key={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(item.id)}
                        aria-label={`Delete ${item.id}`}
                        className="p-1.5 rounded-md dw-text-secondary hover:text-[#EF4444] hover:bg-slate-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Credential Exposure Indicator"
        subtitle="Entered email addresses are immediately masked (s******@domain.example)."
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Email Address (auto-masked on save) *
            </label>
            <input
              type="email"
              value={rawEmail}
              onChange={(e) => setRawEmail(e.target.value)}
              placeholder="sarah@technova.example"
              className="dw-input w-full rounded-lg px-3 py-2 text-sm font-mono"
            />
            {isValidEmail(rawEmail) && (
              <p className="text-[11px] text-[#06B6D4] mt-1 font-mono">
                Stored preview: {maskEmail(rawEmail)}
              </p>
            )}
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
                placeholder="TechNova Solutions"
                className="dw-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Severity
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as ThreatSeverity)}
                className="dw-input w-full rounded-lg px-3 py-2 text-xs"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Exposure Source Notice
              </label>
              <input
                type="text"
                value={exposureSource}
                onChange={(e) => setExposureSource(e.target.value)}
                placeholder="e.g., Authorized Notification #12"
                className="dw-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Detection Date
              </label>
              <input
                type="date"
                value={detectionDate}
                onChange={(e) => setDetectionDate(e.target.value)}
                className="dw-input w-full rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t dw-divider">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg dw-surface-subtle dw-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB]"
            >
              Save Masked Indicator
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete Credential Indicator?"
        description="Remove this masked email exposure indicator from your workspace? This cannot be undone."
        confirmLabel="Delete Indicator"
        onConfirm={() => {
          if (deleteTargetId) deleteCredentialExposure(deleteTargetId);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
