import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  SeverityLabel,
  SimulatedNotice,
} from '../components/UIPrimitives';
import {
  InvestigationStatus,
  SourceClassification,
  ThreatCategory,
  ThreatRecord,
  ThreatSeverity,
} from '../types';
import { exportJsonReport, exportThreatsCsv } from '../services/reportService';
import { normalizeDomain, todayIsoDate } from '../utils/security';

const CATEGORIES: ThreatCategory[] = [
  'Credential Exposure',
  'Data Breach',
  'Malware',
  'Ransomware',
  'Exploit',
  'Vulnerability',
  'Phishing',
  'Domain Exposure',
  'General Threat',
];

const SEVERITIES: ThreatSeverity[] = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES: InvestigationStatus[] = ['Open', 'In Progress', 'Under Review', 'Resolved'];
const CLASSIFICATIONS: SourceClassification[] = [
  'Simulated Intelligence',
  'Authorized Public Feed',
  'Public Advisory Example',
  'User-Imported Report',
];

const SEVERITY_RANK: Record<ThreatSeverity, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

type SortField = 'detectionDate' | 'severity' | 'confidenceScore' | 'title';

interface ThreatFormState {
  title: string;
  description: string;
  category: ThreatCategory;
  organization: string;
  domain: string;
  detectionDate: string;
  source: string;
  sourceClassification: SourceClassification;
  severity: ThreatSeverity;
  confidenceScore: number;
  status: InvestigationStatus;
}

const emptyForm = (defaultOrg: string): ThreatFormState => ({
  title: '',
  description: '',
  category: 'Credential Exposure',
  organization: defaultOrg || '',
  domain: '',
  detectionDate: todayIsoDate(),
  source: 'Manual Analyst Entry',
  sourceClassification: 'User-Imported Report',
  severity: 'High',
  confidenceScore: 80,
  status: 'Open',
});

export const ThreatsPage: React.FC = () => {
  const {
    workspace,
    addThreat,
    updateThreat,
    deleteThreat,
    addInvestigation,
    loadDemoData,
    notify,
  } = useApp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('detectionDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [selectedThreatId, setSelectedThreatId] = useState<string | null>(null);
  const selectedThreat = useMemo(
    () => workspace.threats.find((t) => t.id === selectedThreatId) ?? null,
    [workspace.threats, selectedThreatId]
  );
  const [editingThreat, setEditingThreat] = useState<ThreatRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ThreatRecord | null>(null);
  const [form, setForm] = useState<ThreatFormState>(() =>
    emptyForm(workspace.settings.defaultOrganization)
  );
  const [formError, setFormError] = useState('');

  const filteredThreats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...workspace.threats]
      .filter((t) => {
        if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
        if (severityFilter !== 'All' && t.severity !== severityFilter) return false;
        if (dateFilter && t.detectionDate < dateFilter) return false;
        if (q) {
          const hay = `${t.id} ${t.title} ${t.organization} ${t.domain} ${t.source} ${t.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'detectionDate') {
          cmp = a.detectionDate.localeCompare(b.detectionDate);
        } else if (sortField === 'severity') {
          cmp = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
        } else if (sortField === 'confidenceScore') {
          cmp = a.confidenceScore - b.confidenceScore;
        } else {
          cmp = a.title.localeCompare(b.title);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [workspace.threats, search, categoryFilter, severityFilter, dateFilter, sortField, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const openAddModal = () => {
    setEditingThreat(null);
    setForm(emptyForm(workspace.settings.defaultOrganization));
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (threat: ThreatRecord) => {
    setEditingThreat(threat);
    setForm({
      title: threat.title,
      description: threat.description,
      category: threat.category,
      organization: threat.organization,
      domain: threat.domain,
      detectionDate: threat.detectionDate,
      source: threat.source,
      sourceClassification: threat.sourceClassification,
      severity: threat.severity,
      confidenceScore: threat.confidenceScore,
      status: threat.status,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFormError('Threat title is required.');
      return;
    }
    const cleanDomain = form.domain.trim()
      ? normalizeDomain(form.domain)
      : 'unassigned.example';
    const cleanOrg = form.organization.trim() || 'Unassigned Organization';

    if (editingThreat) {
      updateThreat(editingThreat.id, {
        ...form,
        title: form.title.trim(),
        organization: cleanOrg,
        domain: cleanDomain,
        confidenceScore: Math.max(0, Math.min(100, Number(form.confidenceScore) || 0)),
      });
    } else {
      addThreat({
        ...form,
        title: form.title.trim(),
        organization: cleanOrg,
        domain: cleanDomain,
        confidenceScore: Math.max(0, Math.min(100, Number(form.confidenceScore) || 0)),
        isDemo: false,
      });
    }
    setFormOpen(false);
  };

  const handleCreateInvestigation = (threat: ThreatRecord) => {
    const existing = workspace.investigations.find(
      (i) => i.threatId === threat.id && i.status !== 'Resolved'
    );
    if (existing) {
      notify(`Active investigation ${existing.id} already tracks ${threat.id}.`, 'info');
      return;
    }
    addInvestigation({
      title: `Investigate: ${threat.title.slice(0, 48)}`,
      threatId: threat.id,
      threatTitle: threat.title,
      priority: threat.severity,
      status: 'Open',
      assignee: 'SOC Analyst Team',
      findings: '',
    });
    if (threat.status === 'Open') {
      updateThreat(threat.id, { status: 'In Progress' });
    }
  };

  return (
    <div>
      <PageHeader
        title="Threat Intelligence Monitoring"
        description="Search, filter, triage, add, edit, and export recorded threat intelligence indicators."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                exportThreatsCsv(filteredThreats);
                notify(`Exported ${filteredThreats.length} record(s) to CSV.`, 'success');
              }}
              disabled={filteredThreats.length === 0}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                exportJsonReport(filteredThreats, 'darkwatch-filtered-threats.json');
                notify(`Exported ${filteredThreats.length} record(s) to JSON.`, 'success');
              }}
              disabled={filteredThreats.length === 0}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Threat
            </button>
          </>
        }
      />

      {workspace.threats.some((t) => t.isDemo) && (
        <SimulatedNotice text="Simulated educational records are labeled under Source Classification. Critical and High records automatically generate alerts in Alert Management." />
      )}

      {/* Filter Toolbar */}
      <div className="dw-surface rounded-xl p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 dw-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, title, organization, domain, or source..."
            className="dw-input w-full rounded-lg pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="dw-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          aria-label="Filter by severity"
          className="dw-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="All">All Severities</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter from date"
          className="dw-input rounded-lg px-3 py-2 text-xs font-mono"
        />
      </div>

      {/* Results Count + Clear Filter */}
      <div className="flex items-center justify-between text-xs dw-text-secondary mb-3 px-1">
        <span className="tabular-nums">
          Showing <strong className="dw-text-primary">{filteredThreats.length}</strong> of{' '}
          {workspace.threats.length} threat record(s)
        </span>
        {(search || categoryFilter !== 'All' || severityFilter !== 'All' || dateFilter) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategoryFilter('All');
              setSeverityFilter('All');
              setDateFilter('');
            }}
            className="text-[#3B82F6] hover:underline font-medium"
          >
            Clear filters
          </button>
        )}
      </div>

      {workspace.threats.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No threat records yet"
          description="Add a threat intelligence record manually, import a CSV/JSON/TXT dataset, or load the simulated educational dataset."
          action={
            <>
              <button
                type="button"
                onClick={openAddModal}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB]"
              >
                Add First Threat
              </button>
              <button
                type="button"
                onClick={loadDemoData}
                className="px-4 py-2 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary"
              >
                Load Demo Data
              </button>
            </>
          }
        />
      ) : filteredThreats.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching threat records"
          description="Adjust your search term, category, severity, or date filter to view matching intelligence."
        />
      ) : (
        <div className="dw-surface rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b dw-divider text-[11px] font-semibold dw-text-muted">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('title')}
                      className="inline-flex items-center gap-1 hover:dw-text-primary"
                    >
                      Threat Title <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Organization / Domain</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('detectionDate')}
                      className="inline-flex items-center gap-1 hover:dw-text-primary"
                    >
                      Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('severity')}
                      className="inline-flex items-center gap-1 hover:dw-text-primary"
                    >
                      Severity <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('confidenceScore')}
                      className="inline-flex items-center gap-1 hover:dw-text-primary"
                    >
                      Confidence <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y dw-divider text-[13px]">
                {filteredThreats.map((threat) => (
                  <tr key={threat.id} className="hover:bg-slate-500/5 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs dw-text-secondary whitespace-nowrap tabular-nums">
                      {threat.id}
                    </td>
                    <td className="py-3 px-4 max-w-[240px]">
                      <button
                        type="button"
                        onClick={() => setSelectedThreatId(threat.id)}
                        className="font-medium dw-text-primary hover:text-[#3B82F6] text-left truncate block w-full"
                      >
                        {threat.title}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs dw-text-secondary whitespace-nowrap">
                      {threat.category}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <div className="dw-text-primary font-medium">{threat.organization}</div>
                      <div className="dw-text-muted font-mono text-[11px]">{threat.domain}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs dw-text-secondary whitespace-nowrap tabular-nums">
                      {threat.detectionDate}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <div className="dw-text-secondary">{threat.source}</div>
                      <div className="text-[11px] dw-text-muted">
                        {threat.sourceClassification}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <SeverityLabel severity={threat.severity} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs dw-text-primary tabular-nums">
                      {threat.confidenceScore}%
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={threat.status}
                        onChange={(e) =>
                          updateThreat(threat.id, {
                            status: e.target.value as InvestigationStatus,
                          })
                        }
                        aria-label={`Change status for ${threat.id}`}
                        className="dw-input rounded-md px-2 py-1 text-xs"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedThreatId(threat.id)}
                          aria-label={`View ${threat.id}`}
                          className="p-1.5 rounded-md dw-text-secondary hover:text-[#06B6D4] hover:bg-slate-500/10"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(threat)}
                          aria-label={`Edit ${threat.id}`}
                          className="p-1.5 rounded-md dw-text-secondary hover:text-[#3B82F6] hover:bg-slate-500/10"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(threat)}
                          aria-label={`Delete ${threat.id}`}
                          className="p-1.5 rounded-md dw-text-secondary hover:text-[#EF4444] hover:bg-slate-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Modal */}
      <Modal
        open={Boolean(selectedThreat)}
        onClose={() => setSelectedThreatId(null)}
        title={selectedThreat?.title ?? ''}
        subtitle={
          selectedThreat
            ? `${selectedThreat.id} · ${selectedThreat.category} · ${selectedThreat.detectionDate}`
            : ''
        }
        size="lg"
      >
        {selectedThreat && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b dw-divider pb-4">
              <div>
                <p className="text-[11px] dw-text-muted">Severity</p>
                <div className="mt-1">
                  <SeverityLabel severity={selectedThreat.severity} />
                </div>
              </div>
              <div>
                <p className="text-[11px] dw-text-muted">Confidence</p>
                <p className="mt-1 font-mono font-semibold dw-text-primary tabular-nums">
                  {selectedThreat.confidenceScore}%
                </p>
              </div>
              <div>
                <p className="text-[11px] dw-text-muted">Organization</p>
                <p className="mt-1 font-medium dw-text-primary">
                  {selectedThreat.organization}
                </p>
              </div>
              <div>
                <p className="text-[11px] dw-text-muted">Domain</p>
                <p className="mt-1 font-mono text-xs dw-text-primary">
                  {selectedThreat.domain}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold dw-text-muted mb-1">Summary</h3>
              <p className="text-sm dw-text-primary leading-relaxed">
                {selectedThreat.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="dw-text-muted">Source: </span>
                <span className="dw-text-primary font-medium">{selectedThreat.source}</span>
              </div>
              <div>
                <span className="dw-text-muted">Classification: </span>
                <span className="dw-text-primary font-medium">
                  {selectedThreat.sourceClassification}
                </span>
              </div>
            </div>

            {selectedThreat.keywords && selectedThreat.keywords.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold dw-text-muted mb-1">
                  Extracted Indicators
                </h3>
                <p className="text-xs font-mono dw-text-secondary">
                  {selectedThreat.keywords.join(' · ')}
                </p>
              </div>
            )}

            {selectedThreat.recommendedActions &&
              selectedThreat.recommendedActions.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold dw-text-muted mb-1.5">
                    Recommended Defensive Actions
                  </h3>
                  <ul className="list-disc pl-5 space-y-1 text-xs dw-text-secondary">
                    {selectedThreat.recommendedActions.map((action, i) => (
                      <li key={i}>{action}</li>
                    ))}
                  </ul>
                </div>
              )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t dw-divider">
              <button
                type="button"
                onClick={() => {
                  handleCreateInvestigation(selectedThreat);
                  setSelectedThreatId(null);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#8B5CF6] text-white hover:opacity-90"
              >
                Open Investigation
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedThreat;
                  setSelectedThreatId(null);
                  openEditModal(target);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary"
              >
                Edit Threat
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingThreat ? `Edit ${editingThreat.id}` : 'Add Threat Intelligence Record'}
        subtitle="Record defensive threat indicators. Sensitive credentials are never accepted or displayed."
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Threat Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Lookalike login domain observed for customer portal"
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Summarize observed indicators and context..."
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as ThreatCategory })
                }
                className="dw-input w-full rounded-lg px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Severity
              </label>
              <select
                value={form.severity}
                onChange={(e) =>
                  setForm({ ...form, severity: e.target.value as ThreatSeverity })
                }
                className="dw-input w-full rounded-lg px-3 py-2 text-xs"
              >
                {SEVERITIES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as InvestigationStatus })
                }
                className="dw-input w-full rounded-lg px-3 py-2 text-xs"
              >
                {STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Organization
              </label>
              <input
                type="text"
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                list="monitored-orgs-list"
                placeholder="e.g., TechNova Solutions"
                className="dw-input w-full rounded-lg px-3 py-2 text-sm"
              />
              <datalist id="monitored-orgs-list">
                {workspace.organizations.map((org) => (
                  <option key={org.id} value={org.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Affected Domain
              </label>
              <input
                type="text"
                value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                placeholder="technova.example"
                className="dw-input w-full rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Detection Date
              </label>
              <input
                type="date"
                value={form.detectionDate}
                onChange={(e) => setForm({ ...form, detectionDate: e.target.value })}
                className="dw-input w-full rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Confidence (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.confidenceScore}
                onChange={(e) =>
                  setForm({ ...form, confidenceScore: Number(e.target.value) })
                }
                className="dw-input w-full rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Classification
              </label>
              <select
                value={form.sourceClassification}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sourceClassification: e.target.value as SourceClassification,
                  })
                }
                className="dw-input w-full rounded-lg px-3 py-2 text-xs"
              >
                {CLASSIFICATIONS.map((cl) => (
                  <option key={cl}>{cl}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Source Name
            </label>
            <input
              type="text"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              placeholder="e.g., Manual Analyst Entry"
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t dw-divider">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg dw-surface-subtle dw-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB]"
            >
              {editingThreat ? 'Save Changes' : 'Create Threat'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Threat Record?"
        description={`Remove "${deleteTarget?.title}" (${deleteTarget?.id}) and its linked alerts from your workspace? This cannot be undone.`}
        confirmLabel="Delete Threat"
        onConfirm={() => {
          if (deleteTarget) deleteThreat(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
