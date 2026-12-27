import React, { useMemo, useState } from 'react';
import { Building2, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  SeverityLabel,
} from '../components/UIPrimitives';
import { OrganizationRecord } from '../types';
import { normalizeDomain } from '../utils/security';

interface OrgFormState {
  name: string;
  domain: string;
  emailDomain: string;
  industry: string;
  description: string;
}

const EMPTY_FORM: OrgFormState = {
  name: '',
  domain: '',
  emailDomain: '',
  industry: '',
  description: '',
};

export const OrganizationsPage: React.FC = () => {
  const {
    workspace,
    addOrganization,
    updateOrganization,
    deleteOrganization,
    loadDemoData,
  } = useApp();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OrganizationRecord | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => workspace.organizations.find((o) => o.id === selectedId) ?? null,
    [workspace.organizations, selectedId]
  );
  const [deleteTarget, setDeleteTarget] = useState<OrganizationRecord | null>(null);
  const [form, setForm] = useState<OrgFormState>(EMPTY_FORM);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.organizations.filter((org) => {
      if (!q) return true;
      return `${org.name} ${org.domain} ${org.emailDomain} ${org.industry}`
        .toLowerCase()
        .includes(q);
    });
  }, [workspace.organizations, search]);

  const getOrgStats = (org: OrganizationRecord) => {
    const related = workspace.threats.filter(
      (t) =>
        t.organization.toLowerCase() === org.name.toLowerCase() ||
        t.domain.toLowerCase() === org.domain.toLowerCase()
    );
    const credCount = workspace.credentials.filter(
      (c) =>
        c.organization.toLowerCase() === org.name.toLowerCase() ||
        c.domain.toLowerCase() === org.emailDomain.toLowerCase()
    ).length;
    return {
      threats: related,
      total: related.length,
      critical: related.filter((t) => t.severity === 'Critical').length,
      high: related.filter((t) => t.severity === 'High').length,
      credentials: credCount,
    };
  };

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (org: OrganizationRecord) => {
    setEditing(org);
    setForm({
      name: org.name,
      domain: org.domain,
      emailDomain: org.emailDomain,
      industry: org.industry,
      description: org.description,
    });
    setError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.domain.trim()) {
      setError('Organization name and domain are required.');
      return;
    }
    const cleanDomain = normalizeDomain(form.domain);
    const cleanEmailDomain = form.emailDomain.trim()
      ? normalizeDomain(form.emailDomain)
      : cleanDomain;

    if (editing) {
      updateOrganization(editing.id, {
        name: form.name.trim(),
        domain: cleanDomain,
        emailDomain: cleanEmailDomain,
        industry: form.industry.trim() || 'Technology',
        description: form.description.trim(),
      });
    } else {
      addOrganization({
        name: form.name.trim(),
        domain: cleanDomain,
        emailDomain: cleanEmailDomain,
        industry: form.industry.trim() || 'Technology',
        description: form.description.trim(),
        isDemo: false,
      });
    }
    setFormOpen(false);
  };

  const selectedStats = selected ? getOrgStats(selected) : null;

  return (
    <div>
      <PageHeader
        title="Organization Monitoring"
        description="Manage authorized organizations and domains monitored for credential exposures, mentions, and associated threat records."
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Organization
          </button>
        }
      />

      <div className="mb-5 relative max-w-md">
        <Search className="h-4 w-4 dw-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search organizations or domains..."
          className="dw-input w-full rounded-lg pl-9 pr-3 py-2 text-xs"
        />
      </div>

      {workspace.organizations.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No monitored organizations configured"
          description="Add an authorized organization (for example, TechNova Solutions / technova.example) to correlate threats, NLP relevance, and credential exposure alerts."
          action={
            <>
              <button
                type="button"
                onClick={openAdd}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB]"
              >
                Add Organization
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
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching organizations"
          description="Try a different organization name, domain, or industry keyword."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((org) => {
            const stats = getOrgStats(org);
            return (
              <div
                key={org.id}
                className="dw-surface rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold dw-text-primary truncate">
                        {org.name}
                      </h3>
                      <p className="text-xs font-mono text-[#06B6D4] mt-0.5 truncate">
                        {org.domain}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedId(org.id)}
                        aria-label={`View ${org.name}`}
                        className="p-1.5 rounded-md dw-text-secondary hover:text-[#06B6D4] hover:bg-slate-500/10"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(org)}
                        aria-label={`Edit ${org.name}`}
                        className="p-1.5 rounded-md dw-text-secondary hover:text-[#3B82F6] hover:bg-slate-500/10"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(org)}
                        aria-label={`Remove ${org.name}`}
                        className="p-1.5 rounded-md dw-text-secondary hover:text-[#EF4444] hover:bg-slate-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] dw-text-muted mt-2">
                    {org.industry} · Email: @{org.emailDomain}
                  </p>
                  {org.description && (
                    <p className="text-xs dw-text-secondary mt-2.5 leading-relaxed line-clamp-2">
                      {org.description}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 border-t dw-divider mt-4 pt-3 text-center">
                  <div>
                    <p className="font-mono text-lg font-bold dw-text-primary tabular-nums">
                      {stats.total}
                    </p>
                    <p className="text-[11px] dw-text-muted">Threats</p>
                  </div>
                  <div>
                    <p className="font-mono text-lg font-bold text-[#EF4444] tabular-nums">
                      {stats.critical}
                    </p>
                    <p className="text-[11px] dw-text-muted">Critical</p>
                  </div>
                  <div>
                    <p className="font-mono text-lg font-bold text-[#F59E0B] tabular-nums">
                      {stats.credentials}
                    </p>
                    <p className="text-[11px] dw-text-muted">Exposed IDs</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.name ?? ''}
        subtitle={
          selected
            ? `${selected.domain} · @${selected.emailDomain} · ${selected.industry}`
            : ''
        }
        size="lg"
      >
        {selected && selectedStats && (
          <div className="space-y-5">
            <p className="text-sm dw-text-secondary leading-relaxed">
              {selected.description || 'No description provided.'}
            </p>
            <div className="grid grid-cols-4 gap-3 border-y dw-divider py-4 text-center">
              <div>
                <p className="font-mono text-2xl font-bold dw-text-primary tabular-nums">
                  {selectedStats.total}
                </p>
                <p className="text-[11px] dw-text-muted">Total Threats</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-[#EF4444] tabular-nums">
                  {selectedStats.critical}
                </p>
                <p className="text-[11px] dw-text-muted">Critical</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-[#F59E0B] tabular-nums">
                  {selectedStats.high}
                </p>
                <p className="text-[11px] dw-text-muted">High</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-[#06B6D4] tabular-nums">
                  {selectedStats.credentials}
                </p>
                <p className="text-[11px] dw-text-muted">Masked Emails</p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold dw-text-muted mb-2.5">
                Associated Threat Records
              </h3>
              {selectedStats.threats.length === 0 ? (
                <p className="text-xs dw-text-muted">
                  No threat records are currently linked to this organization.
                </p>
              ) : (
                <div className="divide-y dw-divider border dw-divider rounded-lg overflow-hidden">
                  {selectedStats.threats.map((threat) => (
                    <div
                      key={threat.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium dw-text-primary truncate">{threat.title}</p>
                        <p className="dw-text-muted mt-0.5 font-mono">
                          {threat.id} · {threat.category} · {threat.detectionDate}
                        </p>
                      </div>
                      <SeverityLabel severity={threat.severity} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Organization' : 'Add Authorized Organization'}
        subtitle="Only add organizations and domains you are authorized to monitor."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Organization Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="TechNova Solutions"
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Primary Domain *
              </label>
              <input
                type="text"
                value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                placeholder="technova.example"
                className="dw-input w-full rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Official Email Domain
              </label>
              <input
                type="text"
                value={form.emailDomain}
                onChange={(e) => setForm({ ...form, emailDomain: e.target.value })}
                placeholder="technova.example"
                className="dw-input w-full rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Industry
            </label>
            <input
              type="text"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              placeholder="Cloud Software & SaaS"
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
              placeholder="Scope and monitoring notes..."
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t dw-divider">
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
              {editing ? 'Save Changes' : 'Add Organization'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Organization?"
        description={`Remove "${deleteTarget?.name}" (${deleteTarget?.domain}) from your monitored organization list?`}
        confirmLabel="Remove"
        onConfirm={() => {
          if (deleteTarget) deleteOrganization(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
