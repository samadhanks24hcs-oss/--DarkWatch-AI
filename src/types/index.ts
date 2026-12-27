export type ThreatSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type ThreatCategory =
  | 'Credential Exposure'
  | 'Data Breach'
  | 'Malware'
  | 'Ransomware'
  | 'Exploit'
  | 'Vulnerability'
  | 'Phishing'
  | 'Domain Exposure'
  | 'General Threat';

export type InvestigationStatus =
  | 'Open'
  | 'In Progress'
  | 'Under Review'
  | 'Resolved';

export type SourceClassification =
  | 'Simulated Intelligence'
  | 'Authorized Public Feed'
  | 'Public Advisory Example'
  | 'User-Imported Report';

export interface DemoUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  organization: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  organization: string;
  createdAt: string;
}

export interface ThreatRecord {
  id: string;
  title: string;
  description: string;
  category: ThreatCategory;
  organization: string;
  domain: string;
  detectionDate: string; // ISO YYYY-MM-DD
  source: string;
  sourceClassification: SourceClassification;
  severity: ThreatSeverity;
  confidenceScore: number; // 0-100
  status: InvestigationStatus;
  keywords?: string[];
  recommendedActions?: string[];
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationRecord {
  id: string;
  name: string;
  domain: string;
  emailDomain: string;
  industry: string;
  description: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface CredentialExposureRecord {
  id: string;
  maskedEmail: string;
  domain: string;
  organization: string;
  exposureSource: string;
  exposedFields: string[]; // e.g., ["email", "username"] - NEVER passwords
  severity: ThreatSeverity;
  detectionDate: string;
  status: InvestigationStatus;
  sourceClassification: SourceClassification;
  isDemo?: boolean;
  createdAt: string;
}

export interface VulnerabilityRecord {
  id: string;
  cveId: string;
  name: string;
  description: string;
  cvssScore: number; // 0.0 - 10.0
  severity: ThreatSeverity;
  affectedSoftware: string;
  publicationDate: string;
  remediation: string;
  investigated: boolean;
  sourceClassification: SourceClassification;
  isFictionalExample: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface AlertRecord {
  id: string;
  threatId?: string;
  title: string;
  message: string;
  severity: ThreatSeverity;
  source: string;
  timestamp: string;
  isRead: boolean;
  isResolved: boolean;
  isDemo?: boolean;
}

export interface InvestigationNote {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface InvestigationRecord {
  id: string;
  title: string;
  threatId: string;
  threatTitle: string;
  priority: ThreatSeverity;
  status: InvestigationStatus;
  assignee: string;
  findings: string;
  notes: InvestigationNote[];
  history: { timestamp: string; event: string }[];
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeedItem {
  id: string;
  headline: string;
  source: string;
  adapterId: string;
  category: ThreatCategory;
  publicationDate: string;
  severity: ThreatSeverity;
  summary: string;
  details: string;
  sourceClassification: SourceClassification;
  relatedDomain?: string;
  isDemo?: boolean;
}

export interface FileAnalysisItem {
  rowIndex: number;
  title: string;
  category: ThreatCategory;
  severity: ThreatSeverity;
  riskScore: number;
  organization: string;
  domain: string;
  detectionDate: string;
  source: string;
  description: string;
  isDuplicate: boolean;
  maskedEmail?: string;
  keywords: string[];
}

export interface FileAnalysisReport {
  id: string;
  fileName: string;
  fileType: 'CSV' | 'JSON' | 'TXT';
  fileSizeBytes: number;
  analyzedAt: string;
  totalRows: number;
  validRecords: number;
  duplicateCount: number;
  skippedCount: number;
  averageRiskScore: number;
  severityBreakdown: Record<ThreatSeverity, number>;
  warnings: string[];
  items: FileAnalysisItem[];
}

export interface NLPAnalysisResult {
  preprocessedText: string;
  normalizedTokens: string[];
  detectedCategory: ThreatCategory;
  secondaryCategories: ThreatCategory[];
  extractedKeywords: { keyword: string; domain: string }[];
  sentiment: 'Alarming' | 'Urgent' | 'Cautionary' | 'Neutral';
  urgencyLevel: 'Critical' | 'Elevated' | 'Moderate' | 'Low';
  riskScore: number;
  riskLevel: ThreatSeverity;
  confidenceEstimate: number;
  scoreBreakdown: {
    threatSeverity: { raw: number; weighted: number; max: 40 };
    sensitiveData: { raw: number; weighted: number; max: 25 };
    urgencyIndicators: { raw: number; weighted: number; max: 20 };
    orgRelevance: { raw: number; weighted: number; max: 15 };
  };
  matchedOrganizations: string[];
  explanation: string;
  recommendedActions: string[];
  engine: 'Local Rule-Based NLP' | 'Gemini Enhanced + Local NLP';
}

export interface AppSettings {
  theme: 'dark' | 'light';
  defaultOrganization: string;
  criticalAlertNotifications: boolean;
  highAlertNotifications: boolean;
  autoAlertOnImport: boolean;
  alertRetentionDays: number;
}

export interface WorkspaceData {
  threats: ThreatRecord[];
  organizations: OrganizationRecord[];
  credentials: CredentialExposureRecord[];
  vulnerabilities: VulnerabilityRecord[];
  alerts: AlertRecord[];
  investigations: InvestigationRecord[];
  feedItems: FeedItem[];
  analysisHistory: FileAnalysisReport[];
  settings: AppSettings;
  demoDataLoaded: boolean;
}
