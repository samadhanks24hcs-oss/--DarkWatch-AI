import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  Database,
  FileUp,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EmptyState,
  PageHeader,
  SeverityLabel,
  SimulatedNotice,
  StatusText,
} from '../components/UIPrimitives';
import { formatDate } from '../utils/security';
import { ThreatSeverity } from '../types';

const SEVERITY_COLORS: Record<ThreatSeverity, string> = {
  Critical: '#EF4444',
  High: '#F59E0B',
  Medium: '#06B6D4',
  Low: '#22C55E',
};

const SOURCE_COLORS = ['#3B82F6', '#06B6D4', '#8B5CF6', '#22C55E', '#F59E0B'];

export const DashboardPage: React.FC = () => {
  const { workspace, loadDemoData, clearDemoData } = useApp();
  const { threats, credentials, vulnerabilities, organizations, investigations } = workspace;

  const isDark = workspace.settings.theme === 'dark';
  const gridStroke = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const axisTick = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0D1424' : '#FFFFFF',
    border: `1px solid ${isDark ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.12)'}`,
    borderRadius: '8px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
  };

  // 6 Dynamic KPI Metrics (strictly ZERO when no data is present)
  const metrics = useMemo(() => {
    const exposedDomains = new Set(
      [
        ...threats.map((t) => t.domain),
        ...credentials.map((c) => c.domain),
      ]
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)
    );
    const credentialAlerts =
      credentials.length > 0
        ? credentials.length
        : threats.filter((t) => t.category === 'Credential Exposure').length;
    const vulnAlerts =
      vulnerabilities.length > 0
        ? vulnerabilities.length
        : threats.filter((t) => t.category === 'Vulnerability').length;
    const underInvestigation = threats.filter(
      (t) => t.status === 'In Progress' || t.status === 'Under Review'
    ).length;

    return [
      { label: 'Total Threats Detected', value: threats.length, accent: 'text-[#3B82F6]' },
      {
        label: 'Critical Threats',
        value: threats.filter((t) => t.severity === 'Critical').length,
        accent: 'text-[#EF4444]',
      },
      { label: 'Leaked Credential Alerts', value: credentialAlerts, accent: 'text-[#F59E0B]' },
      { label: 'Exposed Domains', value: exposedDomains.size, accent: 'text-[#06B6D4]' },
      { label: 'Vulnerability Alerts', value: vulnAlerts, accent: 'text-[#8B5CF6]' },
      {
        label: 'Threats Under Investigation',
        value: underInvestigation,
        accent: 'text-[#22C55E]',
      },
    ];
  }, [threats, credentials, vulnerabilities]);

  // Activity over detection dates
  const activityData = useMemo(() => {
    const map = new Map<string, { date: string; total: number; criticalHigh: number }>();
    threats.forEach((t) => {
      const key = t.detectionDate || 'Unknown';
      const entry = map.get(key) ?? { date: key, total: 0, criticalHigh: 0 };
      entry.total += 1;
      if (t.severity === 'Critical' || t.severity === 'High') {
        entry.criticalHigh += 1;
      }
      map.set(key, entry);
    });
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [threats]);

  // Severity distribution
  const severityData = useMemo(() => {
    const order: ThreatSeverity[] = ['Critical', 'High', 'Medium', 'Low'];
    return order.map((severity) => ({
      name: severity,
      value: threats.filter((t) => t.severity === severity).length,
      color: SEVERITY_COLORS[severity],
    }));
  }, [threats]);

  // Category distribution
  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    threats.forEach((t) => counts.set(t.category, (counts.get(t.category) ?? 0) + 1));
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [threats]);

  // Top targeted organizations
  const topOrganizations = useMemo(() => {
    const counts = new Map<string, { name: string; count: number; critical: number }>();
    threats.forEach((t) => {
      const org = t.organization || 'Unassigned';
      const current = counts.get(org) ?? { name: org, count: 0, critical: 0 };
      current.count += 1;
      if (t.severity === 'Critical') current.critical += 1;
      counts.set(org, current);
    });
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [threats]);

  // Source distribution
  const sourceData = useMemo(() => {
    const counts = new Map<string, number>();
    threats.forEach((t) =>
      counts.set(t.sourceClassification, (counts.get(t.sourceClassification) ?? 0) + 1)
    );
    return Array.from(counts.entries()).map(([name, value], i) => ({
      name,
      value,
      color: SOURCE_COLORS[i % SOURCE_COLORS.length],
    }));
  }, [threats]);

  // Security Health Overview (transparently calculated from resolved ratio)
  const securityHealth = useMemo(() => {
    if (threats.length === 0) {
      return { score: 0, resolved: 0, active: 0, label: 'No data recorded' };
    }
    const resolved = threats.filter((t) => t.status === 'Resolved').length;
    const criticalOpen = threats.filter(
      (t) => t.severity === 'Critical' && t.status !== 'Resolved'
    ).length;
    const resolvedRatio = resolved / threats.length;
    const score = Math.max(
      10,
      Math.min(100, Math.round(65 + resolvedRatio * 35 - criticalOpen * 8))
    );
    const label =
      score >= 80
        ? 'Stable Posture'
        : score >= 55
          ? 'Elevated Attention'
          : 'Action Required';
    return { score, resolved, active: threats.length - resolved, label };
  }, [threats]);

  const recentThreats = useMemo(
    () =>
      [...threats]
        .sort((a, b) => b.detectionDate.localeCompare(a.detectionDate))
        .slice(0, 6),
    [threats]
  );

  const hasDemo = threats.some((t) => t.isDemo);

  return (
    <div>
      <PageHeader
        title="Security Operations Dashboard"
        description="Consolidated overview of detected threats, masked credential indicators, exposed domains, and investigation progress."
        actions={
          <>
            {hasDemo ? (
              <button
                type="button"
                onClick={clearDemoData}
                className="px-4 py-2 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90 transition-opacity whitespace-nowrap flex items-center gap-1.5"
              >
                <Database className="h-3.5 w-3.5" />
                Clear Demo Data
              </button>
            ) : (
              <button
                type="button"
                onClick={loadDemoData}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] transition-colors whitespace-nowrap flex items-center gap-1.5"
              >
                <Activity className="h-3.5 w-3.5" />
                Load Demo Data
              </button>
            )}
            <Link
              to="/files"
              className="px-4 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 transition-opacity whitespace-nowrap flex items-center gap-1.5"
            >
              <FileUp className="h-3.5 w-3.5" />
              Import Dataset
            </Link>
          </>
        }
      />

      {hasDemo && (
        <SimulatedNotice text="Simulated educational dataset is currently loaded. Domains ending in .example and masked email indicators are fictional demonstration records — not live dark-web scraping." />
      )}

      {/* 6 Primary KPI Metrics */}
      <section
        aria-label="Key threat metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6"
      >
        {metrics.map((metric) => (
          <div key={metric.label} className="dw-surface rounded-xl p-4 flex flex-col justify-between">
            <span className="text-xs font-medium dw-text-secondary leading-snug">
              {metric.label}
            </span>
            <span
              className={`mt-3 font-mono text-3xl font-bold tracking-tight tabular-nums ${metric.accent}`}
            >
              {metric.value}
            </span>
          </div>
        ))}
      </section>

      {threats.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No threat intelligence records loaded yet"
          description="Your workspace starts cleanly at zero. Load the simulated educational dataset (25 categorized reports, 4 fictional organizations, and 5 example CVEs), import a CSV/JSON/TXT file, or add a threat manually."
          action={
            <>
              <button
                type="button"
                onClick={loadDemoData}
                className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] transition-colors flex items-center gap-2"
              >
                <Activity className="h-4 w-4" />
                Load Demo Data
              </button>
              <Link
                to="/threats"
                className="px-4 py-2.5 text-sm font-semibold rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90 flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Threat Manually
              </Link>
              <Link
                to="/analyzer"
                className="px-4 py-2.5 text-sm font-semibold rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90"
              >
                Try AI Threat Analyzer
              </Link>
            </>
          }
        />
      ) : (
        <>
          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            {/* Threat Activity Overview */}
            <div className="dw-surface rounded-xl p-5 lg:col-span-2 flex flex-col">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold dw-text-primary">
                    Threat Activity Overview
                  </h2>
                  <p className="text-xs dw-text-muted mt-0.5">
                    Daily detections compared against Critical &amp; High priority volume
                  </p>
                </div>
                <span className="text-xs dw-text-muted font-mono tabular-nums whitespace-nowrap">
                  {activityData.length} day(s)
                </span>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activityData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="critGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#EF4444" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: axisTick, fontSize: 11 }}
                      tickFormatter={(v) => String(v).slice(5)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: axisTick, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="Total Detections"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      fill="url(#totalGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="criticalHigh"
                      name="Critical & High"
                      stroke="#EF4444"
                      strokeWidth={2}
                      fill="url(#critGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Severity Distribution */}
            <div className="dw-surface rounded-xl p-5 flex flex-col">
              <h2 className="font-display text-base font-semibold dw-text-primary">
                Severity Distribution
              </h2>
              <p className="text-xs dw-text-muted mt-0.5 mb-2">
                Breakdown by assigned risk tier
              </p>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={severityData.filter((entry) => entry.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {severityData
                        .filter((entry) => entry.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-auto pt-3 border-t dw-divider">
                {severityData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 dw-text-secondary">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold dw-text-primary tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            {/* Category Distribution */}
            <div className="dw-surface rounded-xl p-5 lg:col-span-2">
              <h2 className="font-display text-base font-semibold dw-text-primary">
                Threat Category Distribution
              </h2>
              <p className="text-xs dw-text-muted mt-0.5 mb-4">
                Count of recorded alerts across threat classifications
              </p>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryData}
                    layout="vertical"
                    margin={{ top: 0, right: 18, left: 24, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: axisTick, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={126}
                      tick={{ fill: axisTick, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Records" fill="#06B6D4" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Security Health Overview */}
            <div className="dw-surface rounded-xl p-5 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-base font-semibold dw-text-primary">
                  Security Health Overview
                </h2>
                <p className="text-xs dw-text-muted mt-0.5">
                  Computed from resolved threat ratio and open critical items
                </p>
              </div>

              <div className="my-5">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-4xl font-bold dw-text-primary tabular-nums">
                    {securityHealth.score}
                  </span>
                  <span className="text-sm dw-text-muted font-mono">/ 100</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#06B6D4]">
                  {securityHealth.label}
                </p>
                <div className="mt-3 h-2 w-full rounded-full bg-slate-500/20 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${securityHealth.score}%`,
                      backgroundColor:
                        securityHealth.score >= 80
                          ? '#22C55E'
                          : securityHealth.score >= 55
                            ? '#F59E0B'
                            : '#EF4444',
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2 border-t dw-divider pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="dw-text-secondary">Resolved Threats</span>
                  <span className="font-mono font-semibold dw-text-primary tabular-nums">
                    {securityHealth.resolved}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="dw-text-secondary">Active / Open Threats</span>
                  <span className="font-mono font-semibold dw-text-primary tabular-nums">
                    {securityHealth.active}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="dw-text-secondary">Monitored Organizations</span>
                  <span className="font-mono font-semibold dw-text-primary tabular-nums">
                    {organizations.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="dw-text-secondary">Open Investigations</span>
                  <span className="font-mono font-semibold dw-text-primary tabular-nums">
                    {investigations.filter((i) => i.status !== 'Resolved').length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3: Top Orgs, Source Distribution, Recent Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            <div className="dw-surface rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold dw-text-primary">
                  Top Targeted Organizations
                </h2>
                <Link
                  to="/organizations"
                  className="text-xs font-medium text-[#3B82F6] hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="space-y-3">
                {topOrganizations.map((org) => {
                  const pct = threats.length > 0 ? (org.count / threats.length) * 100 : 0;
                  return (
                    <div key={org.name}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium dw-text-primary truncate pr-2">
                          {org.name}
                        </span>
                        <span className="font-mono dw-text-secondary tabular-nums whitespace-nowrap">
                          {org.count} · {org.critical} crit
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-500/20 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3B82F6]"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="dw-surface rounded-xl p-5">
              <h2 className="font-display text-base font-semibold dw-text-primary mb-1">
                Threat Source Distribution
              </h2>
              <p className="text-xs dw-text-muted mb-4">
                Simulated vs. advisory example vs. imported reports
              </p>
              <div className="space-y-3">
                {sourceData.map((source) => {
                  const pct = Math.round((source.value / threats.length) * 100);
                  return (
                    <div key={source.name} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: source.color }}
                        />
                        <span className="text-xs dw-text-primary truncate">{source.name}</span>
                      </div>
                      <span className="text-xs font-mono dw-text-secondary tabular-nums whitespace-nowrap">
                        {source.value} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="dw-surface rounded-xl p-5">
              <h2 className="font-display text-base font-semibold dw-text-primary mb-4">
                Detection Timeline
              </h2>
              <div className="space-y-3.5">
                {recentThreats.slice(0, 4).map((item) => (
                  <div key={item.id} className="border-b dw-divider last:border-b-0 pb-3 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-[11px] dw-text-muted">
                      <span className="font-mono tabular-nums">{formatDate(item.detectionDate)}</span>
                      <SeverityLabel severity={item.severity} />
                    </div>
                    <p className="text-xs font-medium dw-text-primary mt-1 line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-[11px] dw-text-muted mt-0.5 truncate">
                      {item.organization} · {item.category}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Threat Intelligence Table */}
          <div className="dw-surface rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b dw-divider flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold dw-text-primary">
                  Recent Threat Intelligence
                </h2>
                <p className="text-xs dw-text-muted mt-0.5">
                  Latest recorded threats across monitored organizations
                </p>
              </div>
              <Link
                to="/threats"
                className="text-xs font-semibold text-[#3B82F6] hover:underline flex items-center gap-1 whitespace-nowrap"
              >
                Open Threat Monitoring
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b dw-divider text-[11px] font-semibold dw-text-muted">
                    <th className="py-3 px-5">Threat ID</th>
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Organization</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y dw-divider text-[13px]">
                  {recentThreats.map((threat) => (
                    <tr
                      key={threat.id}
                      className="hover:bg-slate-500/5 transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-xs dw-text-secondary whitespace-nowrap tabular-nums">
                        {threat.id}
                      </td>
                      <td className="py-3 px-4 font-medium dw-text-primary max-w-[280px] truncate">
                        {threat.title}
                      </td>
                      <td className="py-3 px-4 text-xs dw-text-secondary whitespace-nowrap">
                        {threat.category}
                      </td>
                      <td className="py-3 px-4 text-xs dw-text-secondary whitespace-nowrap">
                        {threat.organization}
                      </td>
                      <td className="py-3 px-4">
                        <SeverityLabel severity={threat.severity} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={threat.status} />
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-xs dw-text-muted whitespace-nowrap tabular-nums">
                        {threat.detectionDate}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
