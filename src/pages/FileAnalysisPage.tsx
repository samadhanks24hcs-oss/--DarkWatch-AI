import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FilePlus2,
  FileSearch,
  Import,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageHeader,
  SeverityLabel,
  SimulatedNotice,
} from '../components/UIPrimitives';
import {
  analyzeUploadedFile,
  MAX_UPLOAD_SIZE_BYTES,
} from '../services/fileAnalysisService';
import { FileAnalysisReport } from '../types';
import { downloadBlob, formatBytes, formatDateTime, toCsv } from '../utils/security';
import { exportJsonReport } from '../services/reportService';

export const FileAnalysisPage: React.FC = () => {
  const {
    workspace,
    addAnalysisReport,
    deleteAnalysisReport,
    bulkImportThreats,
    bulkImportCredentials,
    notify,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [activeReportId, setActiveReportId] = useState<string | null>(
    workspace.analysisHistory[0]?.id ?? null
  );
  const activeReport =
    workspace.analysisHistory.find((r) => r.id === activeReportId) ?? null;

  const processFile = async (file: File) => {
    setError('');
    setProcessing(true);
    try {
      const result = await analyzeUploadedFile(file, workspace.organizations);
      if (!result.ok) {
        setError(result.error);
        notify(result.error, 'error');
      } else {
        addAnalysisReport(result.report);
        setActiveReportId(result.report.id);
        notify(
          `Analyzed ${result.report.fileName}: ${result.report.validRecords} valid record(s).`,
          'success'
        );
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleImportToThreats = (report: FileAnalysisReport) => {
    const uniqueItems = report.items.filter((item) => !item.isDuplicate);
    if (uniqueItems.length === 0) {
      notify('No unique records available to import.', 'info');
      return;
    }
    bulkImportThreats(
      uniqueItems.map((item) => ({
        title: item.title,
        description: item.description,
        category: item.category,
        organization: item.organization,
        domain: item.domain,
        detectionDate: item.detectionDate,
        source: item.source,
        sourceClassification: 'User-Imported Report',
        severity: item.severity,
        confidenceScore: Math.max(55, Math.min(95, item.riskScore)),
        status: 'Open',
        keywords: item.keywords,
        isDemo: false,
      })),
      `File Analysis: ${report.fileName}`
    );

    const credItems = uniqueItems.filter((i) => Boolean(i.maskedEmail));
    if (credItems.length > 0) {
      const credRes = bulkImportCredentials(
        credItems.map((i) => ({
          maskedEmail: i.maskedEmail!,
          domain: i.domain,
          organization: i.organization,
          exposureSource: i.source,
          exposedFields: ['email'],
          severity: i.severity,
          detectionDate: i.detectionDate,
          status: 'Open',
          sourceClassification: 'User-Imported Report',
          isDemo: false,
        }))
      );
      if (credRes.added > 0) {
        notify(
          `Also added ${credRes.added} masked email indicator(s) to Credential Exposure.`,
          'info'
        );
      }
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = toCsv(
      ['title', 'description', 'category', 'organization', 'domain', 'severity', 'detectionDate', 'email'],
      [
        [
          'Sample Phishing Domain Alert',
          'Observed lookalike SSO login domain targeting employee credentials',
          'Phishing',
          'TechNova Solutions',
          'technova.example',
          'High',
          '2026-12-25',
          'alex.rivera@technova.example',
        ],
        [
          'Sample Vulnerability Advisory',
          'CVE-EXAMPLE-2026-2004 authentication bypass on legacy portal',
          'Vulnerability',
          'NorthStar FinTech',
          'northstar.example',
          'Critical',
          '2026-12-26',
          '',
        ],
      ]
    );
    downloadBlob(csv, 'darkwatch-sample-input.csv', 'text/csv;charset=utf-8;');
    notify('Sample CSV template downloaded.', 'info');
  };

  const handleExportReportCsv = (report: FileAnalysisReport) => {
    const csv = toCsv(
      ['Row', 'Title', 'Category', 'Severity', 'Risk Score', 'Organization', 'Domain', 'Masked Email', 'Duplicate'],
      report.items.map((item) => [
        item.rowIndex,
        item.title,
        item.category,
        item.severity,
        item.riskScore,
        item.organization,
        item.domain,
        item.maskedEmail ?? '',
        item.isDuplicate ? 'Yes' : 'No',
      ])
    );
    downloadBlob(csv, `${report.id}-analysis.csv`, 'text/csv;charset=utf-8;');
  };

  return (
    <div>
      <PageHeader
        title="File Upload & Analysis Center"
        description="Upload CSV, JSON, or TXT threat intelligence datasets for client-side validation, credential redaction, duplicate detection, and NLP risk scoring."
        actions={
          <>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Add File
            </button>
          </>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.json,.txt"
        onChange={handleFileChange}
        className="hidden"
      />

      <SimulatedNotice text="Uploaded files are parsed strictly as untrusted data inside your browser. Sensitive fields (passwords, tokens, API keys) are automatically stripped, and email addresses are masked." />

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`dw-surface rounded-xl p-8 text-center transition-colors mb-6 ${
          dragging ? 'border-[#3B82F6] bg-[#3B82F6]/10' : 'border-dashed'
        }`}
      >
        <div className="dw-surface-subtle h-12 w-12 rounded-xl flex items-center justify-center mx-auto mb-3">
          <Upload className="h-6 w-6 text-[#3B82F6]" />
        </div>
        <h2 className="font-display text-base font-semibold dw-text-primary">
          {processing
            ? 'Validating and analyzing file...'
            : 'Drop a CSV, JSON, or TXT file here'}
        </h2>
        <p className="text-xs dw-text-secondary mt-1">
          Maximum size: {formatBytes(MAX_UPLOAD_SIZE_BYTES)} · Validates empty files, malformed
          JSON, broken CSV quotes, and missing fields
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={processing}
          className="mt-4 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] disabled:opacity-50 inline-flex items-center gap-2"
        >
          <FilePlus2 className="h-4 w-4" />
          Add File
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5] flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#EF4444]" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Analysis Result */}
      {activeReport && (
        <div className="space-y-5 mb-8">
          <div className="dw-surface rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b dw-divider pb-4 mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold dw-text-primary">
                  {activeReport.fileName}
                </h3>
                <p className="text-xs dw-text-muted font-mono mt-0.5">
                  {activeReport.id} · {activeReport.fileType} ·{' '}
                  {formatBytes(activeReport.fileSizeBytes)} ·{' '}
                  {formatDateTime(activeReport.analyzedAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleImportToThreats(activeReport)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#22C55E] text-white hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Import className="h-3.5 w-3.5" />
                  Import Unique to Threats
                </button>
                <button
                  type="button"
                  onClick={() => handleExportReportCsv(activeReport)}
                  className="px-3 py-2 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportJsonReport(activeReport, `${activeReport.id}-analysis.json`)
                  }
                  className="px-3 py-2 text-xs font-semibold rounded-lg dw-surface-subtle dw-text-primary flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-4">
              <div>
                <p className="text-[11px] dw-text-muted">Total Rows</p>
                <p className="font-mono text-2xl font-bold dw-text-primary tabular-nums">
                  {activeReport.totalRows}
                </p>
              </div>
              <div>
                <p className="text-[11px] dw-text-muted">Valid Extracted</p>
                <p className="font-mono text-2xl font-bold text-[#22C55E] tabular-nums">
                  {activeReport.validRecords}
                </p>
              </div>
              <div>
                <p className="text-[11px] dw-text-muted">Duplicates</p>
                <p className="font-mono text-2xl font-bold text-[#F59E0B] tabular-nums">
                  {activeReport.duplicateCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] dw-text-muted">Skipped</p>
                <p className="font-mono text-2xl font-bold dw-text-secondary tabular-nums">
                  {activeReport.skippedCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] dw-text-muted">Avg Risk Score</p>
                <p className="font-mono text-2xl font-bold text-[#06B6D4] tabular-nums">
                  {activeReport.averageRiskScore}/100
                </p>
              </div>
            </div>

            {activeReport.warnings.length > 0 && (
              <div className="dw-surface-subtle rounded-lg px-4 py-2.5 text-xs dw-text-secondary space-y-1 mb-4">
                <p className="font-semibold text-[#F59E0B]">Parsing Warnings</p>
                {activeReport.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}

            <div className="overflow-x-auto border dw-divider rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b dw-divider text-[11px] font-semibold dw-text-muted">
                    <th className="py-2.5 px-3">Row</th>
                    <th className="py-2.5 px-3">Title</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Severity</th>
                    <th className="py-2.5 px-3 text-right">Risk</th>
                    <th className="py-2.5 px-3">Domain / Email</th>
                    <th className="py-2.5 px-3">Duplicate</th>
                  </tr>
                </thead>
                <tbody className="divide-y dw-divider text-xs">
                  {activeReport.items.map((item) => (
                    <tr key={`${activeReport.id}-${item.rowIndex}`}>
                      <td className="py-2.5 px-3 font-mono dw-text-muted tabular-nums">
                        {item.rowIndex}
                      </td>
                      <td className="py-2.5 px-3 font-medium dw-text-primary max-w-[260px] truncate">
                        {item.title}
                      </td>
                      <td className="py-2.5 px-3 dw-text-secondary whitespace-nowrap">
                        {item.category}
                      </td>
                      <td className="py-2.5 px-3">
                        <SeverityLabel severity={item.severity} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold dw-text-primary tabular-nums">
                        {item.riskScore}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] dw-text-secondary">
                        <div>{item.domain}</div>
                        {item.maskedEmail && (
                          <div className="text-[#06B6D4]">{item.maskedEmail}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {item.isDuplicate ? (
                          <span className="text-[#F59E0B] font-semibold">Duplicate</span>
                        ) : (
                          <span className="text-[#22C55E] inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Unique
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Analysis History */}
      {workspace.analysisHistory.length > 0 && (
        <div className="dw-surface rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b dw-divider flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-[#06B6D4]" />
            <h3 className="font-display text-sm font-semibold dw-text-primary">
              Previous Analysis Reports
            </h3>
          </div>
          <div className="divide-y dw-divider">
            {workspace.analysisHistory.map((report) => (
              <div
                key={report.id}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-500/5"
              >
                <button
                  type="button"
                  onClick={() => setActiveReportId(report.id)}
                  className="text-left min-w-0 flex-1"
                >
                  <p className="text-sm font-medium dw-text-primary truncate">
                    {report.fileName}
                  </p>
                  <p className="text-[11px] dw-text-muted font-mono">
                    {report.fileType} · {report.validRecords} valid ·{' '}
                    {report.duplicateCount} duplicate · Avg risk {report.averageRiskScore}/100
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteAnalysisReport(report.id);
                    if (activeReportId === report.id) {
                      setActiveReportId(null);
                    }
                  }}
                  aria-label={`Delete analysis report ${report.fileName}`}
                  className="p-1.5 rounded-md dw-text-muted hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
