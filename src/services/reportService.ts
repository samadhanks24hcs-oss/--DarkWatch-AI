import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CredentialExposureRecord,
  InvestigationRecord,
  OrganizationRecord,
  ThreatRecord,
  VulnerabilityRecord,
} from '../types';
import { downloadBlob, formatDate, toCsv } from '../utils/security';

export interface SecurityReportPayload {
  generatedBy: string;
  organizationScope: string;
  threats: ThreatRecord[];
  organizations: OrganizationRecord[];
  credentials: CredentialExposureRecord[];
  vulnerabilities: VulnerabilityRecord[];
  investigations: InvestigationRecord[];
}

export function exportThreatsCsv(threats: ThreatRecord[], filename = 'darkwatch-threats.csv'): void {
  const headers = [
    'Threat ID',
    'Title',
    'Category',
    'Organization',
    'Domain',
    'Detection Date',
    'Source',
    'Classification',
    'Severity',
    'Confidence (%)',
    'Status',
  ];
  const rows = threats.map((t) => [
    t.id,
    t.title,
    t.category,
    t.organization,
    t.domain,
    t.detectionDate,
    t.source,
    t.sourceClassification,
    t.severity,
    t.confidenceScore,
    t.status,
  ]);
  downloadBlob(toCsv(headers, rows), filename, 'text/csv;charset=utf-8;');
}

export function exportVulnerabilitiesCsv(
  vulns: VulnerabilityRecord[],
  filename = 'darkwatch-vulnerabilities.csv'
): void {
  const headers = [
    'CVE ID',
    'Name',
    'CVSS Score',
    'Severity',
    'Affected Software',
    'Publication Date',
    'Investigated',
    'Fictional Example',
  ];
  const rows = vulns.map((v) => [
    v.cveId,
    v.name,
    v.cvssScore.toFixed(1),
    v.severity,
    v.affectedSoftware,
    v.publicationDate,
    v.investigated ? 'Yes' : 'No',
    v.isFictionalExample ? 'Yes' : 'No',
  ]);
  downloadBlob(toCsv(headers, rows), filename, 'text/csv;charset=utf-8;');
}

export function exportJsonReport(data: unknown, filename = 'darkwatch-report.json'): void {
  downloadBlob(JSON.stringify(data, null, 2), filename, 'application/json;charset=utf-8;');
}

export function generateSecurityPdfReport(payload: SecurityReportPayload): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(8, 13, 25);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('DarkWatch AI', 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text('Dark Web Threat Intelligence & Monitoring System  ·  Security Report', 40, 62);
  doc.text(`Generated: ${formatDate(new Date().toISOString())}`, pageWidth - 40, 42, {
    align: 'right',
  });
  doc.text(`Analyst: ${payload.generatedBy}`, pageWidth - 40, 62, {
    align: 'right',
  });

  // Disclaimer
  doc.setFillColor(241, 245, 249);
  doc.rect(40, 108, pageWidth - 80, 34, 'F');
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8.5);
  doc.text(
    'Academic Notice: This defensive report may contain simulated or educational threat intelligence records. Sensitive credentials are masked/redacted.',
    50,
    129
  );

  // Executive KPI Summary
  const criticalCount = payload.threats.filter((t) => t.severity === 'Critical').length;
  const highCount = payload.threats.filter((t) => t.severity === 'High').length;
  const openInv = payload.investigations.filter((i) => i.status !== 'Resolved').length;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('1. Executive Summary', 40, 170);

  autoTable(doc, {
    startY: 182,
    theme: 'grid',
    headStyles: { fillColor: [18, 29, 48], textColor: 248 },
    styles: { fontSize: 9, cellPadding: 6 },
    head: [['Metric', 'Count', 'Scope / Notes']],
    body: [
      ['Total Threats Detected', String(payload.threats.length), payload.organizationScope],
      ['Critical Severity Threats', String(criticalCount), 'Immediate defensive triage priority'],
      ['High Severity Threats', String(highCount), 'Prioritized investigation recommended'],
      ['Masked Credential Indicators', String(payload.credentials.length), 'No raw passwords stored or exported'],
      ['Tracked Vulnerabilities', String(payload.vulnerabilities.length), 'Includes example CVE entries if demo loaded'],
      ['Monitored Organizations', String(payload.organizations.length), 'Authorized domain inventory'],
      ['Active Investigations', String(openInv), 'Open, In Progress, or Under Review'],
    ],
  });

  // Threat Records Table
  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 360;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Threat Intelligence Records', 40, afterSummaryY + 30);

  if (payload.threats.length > 0) {
    autoTable(doc, {
      startY: afterSummaryY + 42,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: 255 },
      styles: { fontSize: 8, cellPadding: 5 },
      head: [['ID', 'Title', 'Category', 'Organization', 'Severity', 'Status', 'Date']],
      body: payload.threats.slice(0, 40).map((t) => [
        t.id,
        t.title.slice(0, 42),
        t.category,
        t.organization,
        t.severity,
        t.status,
        t.detectionDate,
      ]),
    });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('No threat records present at report generation time.', 40, afterSummaryY + 48);
  }

  // Footer page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `DarkWatch AI · Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 22,
      { align: 'center' }
    );
  }

  doc.save(`darkwatch-security-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
