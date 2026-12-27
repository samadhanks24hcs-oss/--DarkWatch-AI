import React, { useMemo, useState } from 'react';
import {
  Eye,
  Plus,
  Radio,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EmptyState,
  Modal,
  PageHeader,
  SeverityLabel,
  SimulatedNotice,
} from '../components/UIPrimitives';
import {
  checkAdapterAvailability,
  FEED_ADAPTERS,
} from '../services/feedAdapters';
import { FeedItem } from '../types';

export const FeedPage: React.FC = () => {
  const { workspace, addThreat, loadDemoData, notify } = useApp();
  const [search, setSearch] = useState('');
  const [adapterFilter, setAdapterFilter] = useState('All');
  const [selected, setSelected] = useState<FeedItem | null>(null);
  const [adapterStatusMsg, setAdapterStatusMsg] = useState<string>('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.feedItems.filter((item) => {
      if (adapterFilter !== 'All' && item.adapterId !== adapterFilter) return false;
      if (q) {
        return `${item.headline} ${item.source} ${item.category} ${item.summary}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [workspace.feedItems, search, adapterFilter]);

  const handleCheckAdapter = async (adapterId: string) => {
    const status = await checkAdapterAvailability(adapterId);
    setAdapterStatusMsg(status.message);
    notify(status.message, status.available ? 'success' : 'info');
  };

  const handlePromoteToThreat = (item: FeedItem) => {
    addThreat({
      title: item.headline,
      description: item.details,
      category: item.category,
      organization: workspace.settings.defaultOrganization || 'Unassigned Organization',
      domain: item.relatedDomain || 'feed-item.example',
      detectionDate: item.publicationDate,
      source: item.source,
      sourceClassification: item.sourceClassification,
      severity: item.severity,
      confidenceScore: 82,
      status: 'Open',
      isDemo: false,
    });
    setSelected(null);
  };

  return (
    <div>
      <PageHeader
        title="Threat Intelligence Feed"
        description="Modular threat feed adapters displaying simulated monitoring briefs, advisory examples, and user-imported intelligence."
      />

      <SimulatedNotice text="No live Tor access or criminal marketplace scraping is performed. External public advisory adapters (CISA, NVD CVE, CERT-In) are modular slots that fall back gracefully to local sample data." />

      {/* Modular Source Adapters Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 mb-6">
        {FEED_ADAPTERS.map((adapter) => (
          <div
            key={adapter.id}
            className="dw-surface rounded-xl p-4 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold dw-text-primary leading-snug">
                {adapter.name}
              </p>
              <p className="text-[11px] dw-text-muted mt-1">{adapter.classification}</p>
            </div>
            <div className="mt-3 pt-2.5 border-t dw-divider flex items-center justify-between gap-2">
              <span
                className={`text-[11px] font-medium ${
                  adapter.status === 'local-ready'
                    ? 'text-[#22C55E]'
                    : 'text-[#F59E0B]'
                }`}
              >
                {adapter.status === 'local-ready' ? 'Local Ready' : 'Offline Slot'}
              </span>
              <button
                type="button"
                onClick={() => handleCheckAdapter(adapter.id)}
                className="text-[11px] font-medium text-[#3B82F6] hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="h-3 w-3" /> Check
              </button>
            </div>
          </div>
        ))}
      </div>

      {adapterStatusMsg && (
        <div className="dw-surface-subtle rounded-lg px-4 py-2.5 text-xs dw-text-secondary mb-5">
          {adapterStatusMsg}
        </div>
      )}

      {/* Filter Bar */}
      <div className="dw-surface rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 dw-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search headlines, categories, or sources..."
            className="dw-input w-full rounded-lg pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={adapterFilter}
          onChange={(e) => setAdapterFilter(e.target.value)}
          className="dw-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="All">All Source Adapters</option>
          {FEED_ADAPTERS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {workspace.feedItems.length === 0 ? (
        <EmptyState
          icon={Radio}
          title="Intelligence feed is empty"
          description="Load the simulated educational dataset to inspect sample briefs across monitoring and advisory adapter formats."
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
          title="No matching feed items"
          description="Adjust your search term or select a different source adapter to view intelligence briefs."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="dw-surface rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] dw-text-muted mb-2">
                  <span className="font-mono tabular-nums">{item.publicationDate}</span>
                  <SeverityLabel severity={item.severity} />
                </div>
                <h3 className="font-display text-base font-semibold dw-text-primary leading-snug">
                  {item.headline}
                </h3>
                <p className="text-[11px] dw-text-muted mt-1">
                  {item.source} · {item.category} · {item.sourceClassification}
                </p>
                <p className="text-xs dw-text-secondary mt-3 leading-relaxed">
                  {item.summary}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t dw-divider flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  className="text-xs font-semibold text-[#06B6D4] hover:underline inline-flex items-center gap-1"
                >
                  <Eye className="h-3.5 w-3.5" /> Read Details
                </button>
                <button
                  type="button"
                  onClick={() => handlePromoteToThreat(item)}
                  className="text-xs font-semibold text-[#3B82F6] hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" /> Add to Threats
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.headline ?? ''}
        subtitle={
          selected
            ? `${selected.source} · ${selected.publicationDate} · ${selected.sourceClassification}`
            : ''
        }
        size="lg"
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <SeverityLabel severity={selected.severity} />
              <span className="text-xs dw-text-muted">·</span>
              <span className="text-xs dw-text-secondary">{selected.category}</span>
            </div>
            <p className="dw-text-primary leading-relaxed">{selected.details}</p>
            <div className="pt-4 border-t dw-divider flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg dw-surface-subtle dw-text-primary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handlePromoteToThreat(selected)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB]"
              >
                Add to Threat Monitoring
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
