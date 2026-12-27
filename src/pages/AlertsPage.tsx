import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  MailOpen,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EmptyState,
  PageHeader,
  SeverityLabel,
} from '../components/UIPrimitives';
import { formatDateTime } from '../utils/security';

export const AlertsPage: React.FC = () => {
  const {
    workspace,
    markAlertRead,
    markAllAlertsRead,
    toggleAlertResolved,
    deleteAlert,
    unreadAlertsCount,
  } = useApp();

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState<'all' | 'unread' | 'resolved'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.alerts.filter((alert) => {
      if (severityFilter !== 'All' && alert.severity !== severityFilter) return false;
      if (stateFilter === 'unread' && (alert.isRead || alert.isResolved)) return false;
      if (stateFilter === 'resolved' && !alert.isResolved) return false;
      if (q) {
        return `${alert.title} ${alert.message} ${alert.source}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [workspace.alerts, search, severityFilter, stateFilter]);

  return (
    <div>
      <PageHeader
        title="Alert Management"
        description="Alerts are generated automatically from Critical and High threat records, file imports, and demo events."
        actions={
          <button
            type="button"
            onClick={markAllAlertsRead}
            disabled={unreadAlertsCount === 0}
            className="px-4 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read ({unreadAlertsCount})
          </button>
        }
      />

      {/* Filter Toolbar */}
      <div className="dw-surface rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 dw-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alert title, source, or message..."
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
        <div className="flex items-center gap-1 p-1 rounded-lg dw-surface-subtle shrink-0">
          {(['all', 'unread', 'resolved'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStateFilter(tab)}
              className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                stateFilter === tab
                  ? 'bg-[#3B82F6] text-white'
                  : 'dw-text-secondary hover:dw-text-primary'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {workspace.alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No alerts triggered yet"
          description="Alerts are generated strictly from real application events — add a Critical or High threat record, import a dataset, or load the simulated demo data."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching alerts"
          description="Adjust your severity or status filter to inspect other alerts."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((alert) => (
            <div
              key={alert.id}
              className={`dw-surface rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${
                alert.isResolved ? 'opacity-70' : ''
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5 text-xs mb-1">
                  <SeverityLabel severity={alert.severity} />
                  <span className="dw-text-muted">·</span>
                  <span className="font-mono text-[11px] dw-text-muted tabular-nums">
                    {formatDateTime(alert.timestamp)}
                  </span>
                  {!alert.isRead && !alert.isResolved && (
                    <>
                      <span className="dw-text-muted">·</span>
                      <span className="text-[11px] font-semibold text-[#3B82F6]">Unread</span>
                    </>
                  )}
                  {alert.isResolved && (
                    <>
                      <span className="dw-text-muted">·</span>
                      <span className="text-[11px] font-semibold text-[#22C55E]">Resolved</span>
                    </>
                  )}
                </div>
                <h3 className="text-sm font-semibold dw-text-primary">{alert.title}</h3>
                <p className="text-xs dw-text-secondary mt-1">{alert.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!alert.isRead && (
                  <button
                    type="button"
                    onClick={() => markAlertRead(alert.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90 flex items-center gap-1"
                  >
                    <MailOpen className="h-3.5 w-3.5" />
                    Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggleAlertResolved(alert.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1 ${
                    alert.isResolved
                      ? 'dw-surface-subtle dw-text-secondary'
                      : 'bg-[#22C55E]/15 text-[#22C55E] hover:bg-[#22C55E]/25'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {alert.isResolved ? 'Reopen' : 'Resolve'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteAlert(alert.id)}
                  aria-label={`Delete alert ${alert.id}`}
                  className="p-2 rounded-lg dw-text-muted hover:text-[#EF4444] hover:bg-slate-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
