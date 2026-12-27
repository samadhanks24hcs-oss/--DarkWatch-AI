import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  Search,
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
import { ThreatSeverity } from '../types';
import { exportJsonReport, exportVulnerabilitiesCsv } from '../services/reportService';
import { todayIsoDate } from '../utils/security';

export const VulnerabilitiesPage: React.FC = () => {
  const {
    workspace,
    addVulnerability,
    toggleVulnerabilityInvestigated,
    deleteVulnerability,
    loadDemoData,
    notify,
  } = useApp();

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => workspace.vulnerabilities.find((v) => v.id === selectedId) ?? null,
    [workspace.vulnerabilities, selectedId]
  );
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [cveId, setCveId] = useState('');
  const [name, setName] = useState('');
  const [affectedSoftware, setAffectedSoftware] = useState('');
  const [cvssScore, setCvssScore] = useState(7.5);
  const [severity, setSeverity] = useState<ThreatSeverity>('High');
  const [description, setDescription] = useState('');
  const [remediation, setRemediation] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...workspace.vulnerabilities]
      .filter((v) => {
        if (severityFilter !== 'All' && v.severity !== severityFilter) return false;
        if (q) {
          return `${v.cveId} ${v.name} ${v.affectedSoftware} ${v.description}`
            .toLowerCase()
            .includes(q);
        }
        return true;
      })
      .sort((a, b) =>
        sortDir === 'desc' ? b.cvssScore - a.cvssScore : a.cvssScore - b.cvssScore
      );
  }, [workspace.vulnerabilities, search, severityFilter, sortDir]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cveId.trim() || !name.trim()) {
      setFormError('CVE identifier and vulnerability name are required.');
      return;
    }
    const clampedScore = Math.max(0, Math.min(10, Number(cvssScore) || 0));
    addVulnerability({
      cveId: cveId.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim() || 'No description supplied.',
      cvssScore: clampedScore,
      severity,
      affectedSoftware: affectedSoftware.trim() || 'Unspecified component',
      publicationDate: todayIsoDate(),
      remediation: remediation.trim() || 'Apply vendor patches and verify exposure.',
      investigated: false,
      sourceClassification: 'User-Imported Report',
      isFictionalExample: cveId.toUpperCase().includes('EXAMPLE'),
      isDemo: false,
    });
    setCveId('');
    setName('');
    setAffectedSoftware('');
    setDescription('');
    setRemediation('');
    setFormError('');
    setAddOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Vulnerability Monitoring"
        description="Track CVE advisories, CVSS risk scores, affected software inventories, and remediation guidance."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                exportVulnerabilitiesCsv(filtered);
                notify(`Exported ${filtered.length} vulnerability record(s) to CSV.`, 'success');
              }}
              disabled={filtered.length === 0}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                exportJsonReport(filtered, 'darkwatch-vulnerabilities.json');
                notify('Exported vulnerability JSON report.', 'success');
              }}
              disabled={filtered.length === 0}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Advisory
            </button>
          </>
        }
      />

      <SimulatedNotice text="All demonstration identifiers use the prefix CVE-EXAMPLE-2026-xxxx to clearly distinguish fictional educational advisories from real National Vulnerability Database records." />

      <div className="dw-surface rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 dw-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search CVE ID, name, or affected software..."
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
        <button
          type="button"
          onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          className="dw-input rounded-lg px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <ArrowUpDown className="h-3.5 w-3.5" />
          CVSS: {sortDir === 'desc' ? 'Highest First' : 'Lowest First'}
        </button>
      </div>

      {workspace.vulnerabilities.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No vulnerabilities tracked yet"
          description="Load the simulated dataset to explore 5 clearly labeled fictional example CVE records, or add a verified advisory manually."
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
          title="No matching vulnerabilities"
          description="Adjust your search query or severity filter to view matching advisories."
        />
      ) : (
        <div className="dw-surface rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b dw-divider text-[11px] font-semibold dw-text-muted">
                  <th className="py-3 px-4">CVE Identifier</th>
                  <th className="py-3 px-4">Vulnerability Name</th>
                  <th className="py-3 px-4 text-right">CVSS</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Affected Software</th>
                  <th className="py-3 px-4">Published</th>
                  <th className="py-3 px-4">Investigated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y dw-divider text-[13px]">
                {filtered.map((vuln) => (
                  <tr key={vuln.id} className="hover:bg-slate-500/5 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#06B6D4] whitespace-nowrap">
                      {vuln.cveId}
                    </td>
                    <td className="py-3 px-4 max-w-[260px]">
                      <button
                        type="button"
                        onClick={() => setSelectedId(vuln.id)}
                        className="font-medium dw-text-primary hover:text-[#3B82F6] text-left truncate block w-full"
                      >
                        {vuln.name}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold dw-text-primary tabular-nums whitespace-nowrap">
                      {vuln.cvssScore.toFixed(1)}
                    </td>
                    <td className="py-3 px-4">
                      <SeverityLabel severity={vuln.severity} />
                    </td>
                    <td className="py-3 px-4 text-xs dw-text-secondary max-w-[220px] truncate">
                      {vuln.affectedSoftware}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs dw-text-muted whitespace-nowrap tabular-nums">
                      {vuln.publicationDate}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleVulnerabilityInvestigated(vuln.id)}
                        className={`text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                          vuln.investigated ? 'text-[#22C55E]' : 'dw-text-muted hover:dw-text-primary'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {vuln.investigated ? 'Investigated' : 'Mark Reviewed'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedId(vuln.id)}
                        aria-label={`View ${vuln.cveId}`}
                        className="p-1.5 rounded-md dw-text-secondary hover:text-[#06B6D4]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(vuln.id)}
                        aria-label={`Delete ${vuln.cveId}`}
                        className="p-1.5 rounded-md dw-text-secondary hover:text-[#EF4444]"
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

      {/* Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.cveId ?? ''}
        subtitle={selected?.name ?? ''}
        size="lg"
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-4 border-b dw-divider pb-3">
              <SeverityLabel severity={selected.severity} />
              <span className="font-mono text-sm font-bold dw-text-primary tabular-nums">
                CVSS {selected.cvssScore.toFixed(1)}
              </span>
              <span className="text-xs dw-text-muted">
                Published {selected.publicationDate}
              </span>
            </div>
            <div>
              <h4 className="text-xs font-semibold dw-text-muted mb-1">Affected Software</h4>
              <p className="text-xs font-mono dw-text-primary">{selected.affectedSoftware}</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold dw-text-muted mb-1">Description</h4>
              <p className="text-sm dw-text-secondary leading-relaxed">
                {selected.description}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold dw-text-muted mb-1">
                Remediation Recommendation
              </h4>
              <p className="text-sm dw-text-primary leading-relaxed">
                {selected.remediation}
              </p>
            </div>
            {selected.isFictionalExample && (
              <p className="text-xs text-[#F59E0B]">
                Labeled as a fictional educational CVE example for academic demonstration.
              </p>
            )}
            <div className="pt-3 border-t dw-divider flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => toggleVulnerabilityInvestigated(selected.id)}
                className={`px-4 py-2 text-xs font-semibold rounded-lg ${
                  selected.investigated
                    ? 'dw-surface-subtle dw-text-secondary'
                    : 'bg-[#22C55E] text-white'
                }`}
              >
                {selected.investigated ? 'Mark Unreviewed' : 'Mark Investigated'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Vulnerability Advisory"
        subtitle="Use CVE-EXAMPLE- prefix for fictional/classroom scenarios."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                CVE Identifier *
              </label>
              <input
                type="text"
                value={cveId}
                onChange={(e) => setCveId(e.target.value)}
                placeholder="CVE-EXAMPLE-2026-2100"
                className="dw-input w-full rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                CVSS Score (0–10)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={cvssScore}
                onChange={(e) => setCvssScore(Number(e.target.value))}
                className="dw-input w-full rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Vulnerability Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Affected Software
              </label>
              <input
                type="text"
                value={affectedSoftware}
                onChange={(e) => setAffectedSoftware(e.target.value)}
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
                <option>Critical</option>
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Remediation
            </label>
            <textarea
              rows={2}
              value={remediation}
              onChange={(e) => setRemediation(e.target.value)}
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t dw-divider">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg dw-surface-subtle dw-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white"
            >
              Save Advisory
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete Vulnerability Record?"
        description="Remove this vulnerability advisory from your workspace? This cannot be undone."
        confirmLabel="Delete Advisory"
        onConfirm={() => {
          if (deleteTargetId) deleteVulnerability(deleteTargetId);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
