import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Download,
  FileText,
  Printer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState, PageHeader, SimulatedNotice } from '../components/UIPrimitives';
import {
  exportJsonReport,
  exportThreatsCsv,
  generateSecurityPdfReport,
} from '../services/reportService';
import { ThreatSeverity } from '../types';

const SEVERITY_COLORS: Record<ThreatSeverity, string> = {
  Critical: '#EF4444',
  High: '#F59E0B',
  Medium: '#06B6D4',
  Low: '#22C55E',
};

export const AnalyticsPage: React.FC = () => {
  const { user, workspace, loadDemoData, notify } = useApp();
  const { threats, vulnerabilities, investigations, credentials, organizations } = workspace;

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

  const monthlyTrend = useMemo(() => {
    const map = new Map<string, number>();
    threats.forEach((t) => {
      const month = /^\d{4}-\d{2}/.test(t.detectionDate)
        ? t.detectionDate.slice(0, 7)
        : 'Unknown';
      map.set(month, (map.get(month) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [threats]);

  const categoryComparison = useMemo(() => {
    const map = new Map<string, number>();
    threats.forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + 1));
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [threats]);

  const severityBreakdown = useMemo(
    () =>
      (['Critical', 'High', 'Medium', 'Low'] as ThreatSeverity[]).map((s) => ({
        name: s,
        value: threats.filter((t) => t.severity === s).length,
        color: SEVERITY_COLORS[s],
      })),
    [threats]
  );

  const orgExposure = useMemo(() => {
    const map = new Map<string, number>();
    threats.forEach((t) => map.set(t.organization, (map.get(t.organization) ?? 0) + 1));
    return Array.from(map.entries())
      .map(([org, threatsCount]) => ({ org, threatsCount }))
      .sort((a, b) => b.threatsCount - a.threatsCount)
      .slice(0, 6);
  }, [threats]);

  const investigationProgress = useMemo(() => {
    const statuses = ['Open', 'In Progress', 'Under Review', 'Resolved'] as const;
    return statuses.map((status) => ({
      status,
      threats: threats.filter((t) => t.status === status).length,
      cases: investigations.filter((i) => i.status === status).length,
    }));
  }, [threats, investigations]);

  const handleDownloadPdf = () => {
    try {
      generateSecurityPdfReport({
        generatedBy: user?.fullName || 'Analyst',
        organizationScope: `${organizations.length} monitored organization(s)`,
        threats,
        organizations,
        credentials,
        vulnerabilities,
        investigations,
      });
      notify('PDF security report generated and downloaded.', 'success');
    } catch {
      notify('Unable to generate PDF report in this browser. Try CSV or JSON export.', 'error');
    }
  };

  const handleExportJson = () => {
    exportJsonReport(
      {
        generatedAt: new Date().toISOString(),
        generatedBy: user?.fullName,
        summary: {
          totalThreats: threats.length,
          criticalThreats: threats.filter((t) => t.severity === 'Critical').length,
          credentialsCount: credentials.length,
          vulnerabilitiesCount: vulnerabilities.length,
          organizationsCount: organizations.length,
          investigationsCount: investigations.length,
        },
        threats,
        vulnerabilities,
        investigations,
        organizations,
      },
      `darkwatch-analytics-${new Date().toISOString().slice(0, 10)}.json`
    );
    notify('JSON analytics report downloaded.', 'success');
  };

  return (
    <div>
      <PageHeader
        title="Analytics & Security Reports"
        description="Interactive trend visualizations and exportable executive security reports compiled strictly from your workspace data."
        actions={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap no-print"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Report
            </button>
            <button
              type="button"
              onClick={() => {
                exportThreatsCsv(threats, 'darkwatch-analytics-threats.csv');
                notify('CSV report downloaded.', 'success');
              }}
              disabled={threats.length === 0}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap no-print"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap no-print"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap no-print"
            >
              <FileText className="h-3.5 w-3.5" />
              Download PDF
            </button>
          </>
        }
      />

      {threats.some((t) => t.isDemo) && (
        <SimulatedNotice text="Charts and downloadable PDF/CSV/JSON reports currently reflect the loaded simulated educational dataset." />
      )}

      {threats.length === 0 && vulnerabilities.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No analytics data available"
          description="Import or add threat intelligence records, or load the demo dataset to populate all charts and generate PDF reports."
          action={
            <button
              type="button"
              onClick={loadDemoData}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white"
            >
              Load Demo Data
            </button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="dw-surface rounded-xl p-4">
              <p className="text-xs dw-text-muted">Avg Vulnerability CVSS</p>
              <p className="font-mono text-2xl font-bold text-[#8B5CF6] mt-1 tabular-nums">
                {vulnerabilities.length > 0
                  ? (
                      vulnerabilities.reduce((acc, v) => acc + v.cvssScore, 0) /
                      vulnerabilities.length
                    ).toFixed(1)
                  : '0.0'}
              </p>
            </div>
            <div className="dw-surface rounded-xl p-4">
              <p className="text-xs dw-text-muted">Resolution Rate</p>
              <p className="font-mono text-2xl font-bold text-[#22C55E] mt-1 tabular-nums">
                {threats.length > 0
                  ? `${Math.round(
                      (threats.filter((t) => t.status === 'Resolved').length / threats.length) *
                        100
                    )}%`
                  : '0%'}
              </p>
            </div>
            <div className="dw-surface rounded-xl p-4">
              <p className="text-xs dw-text-muted">Masked Exposure Indicators</p>
              <p className="font-mono text-2xl font-bold text-[#F59E0B] mt-1 tabular-nums">
                {credentials.length}
              </p>
            </div>
            <div className="dw-surface rounded-xl p-4">
              <p className="text-xs dw-text-muted">Investigated CVEs</p>
              <p className="font-mono text-2xl font-bold text-[#06B6D4] mt-1 tabular-nums">
                {vulnerabilities.filter((v) => v.investigated).length} / {vulnerabilities.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Monthly Threat Trends */}
            <div className="dw-surface rounded-xl p-5">
              <h2 className="font-display text-base font-semibold dw-text-primary mb-1">
                Monthly Threat Trends
              </h2>
              <p className="text-xs dw-text-muted mb-4">Total detections aggregated by month</p>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyTrend} margin={{ top: 8, right: 16, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="count" name="Threats" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Severity Distribution */}
            <div className="dw-surface rounded-xl p-5">
              <h2 className="font-display text-base font-semibold dw-text-primary mb-1">
                Severity Distribution
              </h2>
              <p className="text-xs dw-text-muted mb-4">Share of recorded threats by severity tier</p>
              <div className="h-[195px] flex items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={severityBreakdown.filter((s) => s.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={80}
                      stroke="none"
                      paddingAngle={2}
                    >
                      {severityBreakdown
                        .filter((s) => s.value > 0)
                        .map((s) => (
                          <Cell key={s.name} fill={s.color} />
                        ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t dw-divider">
                {severityBreakdown.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-1 text-xs">
                    <span className="flex items-center gap-1.5 dw-text-secondary">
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

            {/* Threat Category Comparison */}
            <div className="dw-surface rounded-xl p-5">
              <h2 className="font-display text-base font-semibold dw-text-primary mb-1">
                Threat Category Comparison
              </h2>
              <p className="text-xs dw-text-muted mb-4">Volume across detected categories</p>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryComparison} margin={{ top: 8, right: 12, left: -18, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: axisTick, fontSize: 10 }}
                      angle={-22}
                      textAnchor="end"
                      interval={0}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis allowDecimals={false} tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Records" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Organization Exposure */}
            <div className="dw-surface rounded-xl p-5">
              <h2 className="font-display text-base font-semibold dw-text-primary mb-1">
                Organization Exposure Statistics
              </h2>
              <p className="text-xs dw-text-muted mb-4">Total threat records linked per organization</p>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={orgExposure} layout="vertical" margin={{ top: 4, right: 18, left: 24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="org" width={132} tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="threatsCount" name="Threats" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Investigation Progress */}
          <div className="dw-surface rounded-xl p-5">
            <h2 className="font-display text-base font-semibold dw-text-primary mb-1">
              Investigation &amp; Threat Lifecycle Progress
            </h2>
            <p className="text-xs dw-text-muted mb-4">Comparison of threat triage status vs. open investigation cases</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={investigationProgress} margin={{ top: 8, right: 16, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="status" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="threats" name="Threats" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cases" name="Investigations" fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
