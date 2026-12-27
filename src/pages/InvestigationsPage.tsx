import React, { useEffect, useMemo, useState } from 'react';
import {
  FolderSearch,
  MessageSquarePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  SeverityLabel,
  StatusText,
} from '../components/UIPrimitives';
import { InvestigationStatus, ThreatSeverity } from '../types';
import { formatDateTime } from '../utils/security';

const STATUSES: InvestigationStatus[] = ['Open', 'In Progress', 'Under Review', 'Resolved'];
const PRIORITIES: ThreatSeverity[] = ['Critical', 'High', 'Medium', 'Low'];

export const InvestigationsPage: React.FC = () => {
  const {
    workspace,
    addInvestigation,
    updateInvestigation,
    addInvestigationNote,
    deleteInvestigation,
    loadDemoData,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedId, setSelectedId] = useState<string | null>(
    workspace.investigations[0]?.id ?? null
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (workspace.investigations.length === 0) {
      setSelectedId(null);
    } else if (!selectedId || !workspace.investigations.some((i) => i.id === selectedId)) {
      setSelectedId(workspace.investigations[0].id);
    }
  }, [workspace.investigations, selectedId]);

  const [title, setTitle] = useState('');
  const [threatId, setThreatId] = useState('');
  const [priority, setPriority] = useState<ThreatSeverity>('High');
  const [assignee, setAssignee] = useState('SOC Analyst Team');
  const [findings, setFindings] = useState('');
  const [newNote, setNewNote] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(
    () =>
      workspace.investigations.filter(
        (inv) => statusFilter === 'All' || inv.status === statusFilter
      ),
    [workspace.investigations, statusFilter]
  );

  const selected = workspace.investigations.find((inv) => inv.id === selectedId) ?? null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Investigation title is required.');
      return;
    }
    const linked = workspace.threats.find((t) => t.id === threatId);
    const created = addInvestigation({
      title: title.trim(),
      threatId: linked?.id || 'MANUAL-CASE',
      threatTitle: linked?.title || 'Unlinked analyst investigation',
      priority,
      status: 'Open',
      assignee: assignee.trim() || 'SOC Analyst Team',
      findings: findings.trim(),
    });
    setSelectedId(created.id);
    setTitle('');
    setThreatId('');
    setFindings('');
    setFormError('');
    setCreateOpen(false);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !newNote.trim()) return;
    addInvestigationNote(selected.id, newNote);
    setNewNote('');
  };

  return (
    <div>
      <PageHeader
        title="Investigation Center"
        description="Assign threats to structured investigations, record analyst notes, track findings, and close resolved cases."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            New Investigation
          </button>
        }
      />

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 mb-5">
        {['All', ...STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              statusFilter === st
                ? 'bg-[#3B82F6] text-white'
                : 'dw-surface-subtle dw-text-secondary hover:dw-text-primary'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {workspace.investigations.length === 0 ? (
        <EmptyState
          icon={FolderSearch}
          title="No investigations open"
          description="Create a new investigation linked to a threat record, or load the simulated educational dataset."
          action={
            <>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white"
              >
                Create Investigation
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
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Case List */}
          <div className="dw-surface rounded-xl divide-y dw-divider overflow-hidden">
            {filtered.length === 0 ? (
              <p className="p-5 text-xs dw-text-muted text-center">
                No investigations match this status.
              </p>
            ) : (
              filtered.map((inv) => {
                const isSelected = inv.id === selected?.id;
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedId(inv.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-[#3B82F6]/12' : 'hover:bg-slate-500/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                      <span className="font-mono dw-text-muted">{inv.id}</span>
                      <StatusText status={inv.status} />
                    </div>
                    <p className="text-sm font-semibold dw-text-primary line-clamp-1">
                      {inv.title}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <SeverityLabel severity={inv.priority} />
                      <span className="text-[11px] dw-text-muted truncate max-w-[140px]">
                        {inv.assignee}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Selected Case Detail */}
          <div className="dw-surface rounded-xl p-5 lg:col-span-2">
            {!selected ? (
              <p className="text-sm dw-text-muted py-12 text-center">
                Select an investigation case from the list to view notes, findings, and history.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b dw-divider pb-4">
                  <div>
                    <p className="font-mono text-xs text-[#06B6D4]">
                      {selected.id} · Linked: {selected.threatId}
                    </p>
                    <h2 className="font-display text-xl font-bold dw-text-primary mt-1">
                      {selected.title}
                    </h2>
                    <p className="text-xs dw-text-secondary mt-0.5">{selected.threatTitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteId(selected.id)}
                    aria-label="Delete investigation"
                    className="p-2 rounded-lg dw-text-muted hover:text-[#EF4444] hover:bg-slate-500/10 self-start"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] dw-text-muted mb-1">Status</label>
                    <select
                      value={selected.status}
                      onChange={(e) =>
                        updateInvestigation(selected.id, {
                          status: e.target.value as InvestigationStatus,
                        })
                      }
                      className="dw-input w-full rounded-lg px-3 py-2 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] dw-text-muted mb-1">Priority</label>
                    <select
                      value={selected.priority}
                      onChange={(e) =>
                        updateInvestigation(selected.id, {
                          priority: e.target.value as ThreatSeverity,
                        })
                      }
                      className="dw-input w-full rounded-lg px-3 py-2 text-xs"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] dw-text-muted mb-1">Assignee</label>
                    <input
                      type="text"
                      value={selected.assignee}
                      onChange={(e) =>
                        updateInvestigation(selected.id, { assignee: e.target.value })
                      }
                      className="dw-input w-full rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Findings */}
                <div>
                  <label className="block text-xs font-semibold dw-text-secondary mb-1.5">
                    Key Findings &amp; Root Cause Notes
                  </label>
                  <textarea
                    rows={3}
                    value={selected.findings}
                    onChange={(e) =>
                      updateInvestigation(selected.id, { findings: e.target.value })
                    }
                    placeholder="Document verified findings and containment steps..."
                    className="dw-input w-full rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                {/* Analyst Notes */}
                <div className="border-t dw-divider pt-4">
                  <h3 className="text-xs font-semibold dw-text-secondary mb-3">
                    Investigation Notes ({selected.notes.length})
                  </h3>
                  <div className="space-y-2.5 mb-3">
                    {selected.notes.length === 0 ? (
                      <p className="text-xs dw-text-muted">No notes added yet.</p>
                    ) : (
                      selected.notes.map((note) => (
                        <div key={note.id} className="dw-surface-subtle rounded-lg px-3.5 py-2.5">
                          <div className="flex items-center justify-between text-[11px] dw-text-muted mb-1">
                            <span className="font-semibold dw-text-primary">{note.author}</span>
                            <span className="font-mono tabular-nums">
                              {formatDateTime(note.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs dw-text-secondary leading-relaxed">
                            {note.content}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <input
                      type="text"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Append a timestamped analyst note..."
                      className="dw-input flex-1 rounded-lg px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Add Note
                    </button>
                  </form>
                </div>

                {/* History */}
                <div className="border-t dw-divider pt-4">
                  <h3 className="text-xs font-semibold dw-text-secondary mb-2">
                    Case History
                  </h3>
                  <ul className="space-y-1.5 text-xs dw-text-muted">
                    {[...selected.history].reverse().map((h, i) => (
                      <li key={i} className="flex items-center justify-between gap-3">
                        <span className="dw-text-secondary">{h.event}</span>
                        <span className="font-mono text-[11px] whitespace-nowrap tabular-nums">
                          {formatDateTime(h.timestamp)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Investigation Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Open New Investigation"
        subtitle="Link a threat record and assign priority."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Investigation Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Triage suspicious SSO indicator spike"
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Link Threat Record
            </label>
            <select
              value={threatId}
              onChange={(e) => setThreatId(e.target.value)}
              className="dw-input w-full rounded-lg px-3 py-2 text-xs"
            >
              <option value="">None (standalone investigation)</option>
              {workspace.threats.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} — {t.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ThreatSeverity)}
                className="dw-input w-full rounded-lg px-3 py-2 text-xs"
              >
                {PRIORITIES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium dw-text-secondary mb-1">
                Assignee
              </label>
              <input
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="dw-input w-full rounded-lg px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium dw-text-secondary mb-1">
              Initial Findings
            </label>
            <textarea
              rows={2}
              value={findings}
              onChange={(e) => setFindings(e.target.value)}
              className="dw-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t dw-divider">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg dw-surface-subtle dw-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white"
            >
              Open Case
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Investigation?"
        description="This permanently removes the selected investigation case and all attached notes from your local workspace."
        confirmLabel="Delete Case"
        onConfirm={() => {
          if (deleteId) {
            deleteInvestigation(deleteId);
            if (selectedId === deleteId) setSelectedId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
