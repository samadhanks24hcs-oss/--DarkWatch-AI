import {
  FileAnalysisItem,
  FileAnalysisReport,
  OrganizationRecord,
  ThreatCategory,
  ThreatSeverity,
} from '../types';
import { analyzeThreatText } from './nlpEngine';
import {
  generateId,
  maskEmail,
  normalizeDomain,
  normalizeIsoDate,
  redactSensitiveText,
  stripSensitiveFields,
  todayIsoDate,
} from '../utils/security';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_EXTENSIONS = ['csv', 'json', 'txt'] as const;

export interface FileParseError {
  ok: false;
  error: string;
}

export interface FileParseSuccess {
  ok: true;
  report: FileAnalysisReport;
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, escaped quotes, and CRLF.
 */
function parseCsvRows(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field.trim());
      field = '';
    } else if (char === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (char === '\n' || char === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (inQuotes) {
    throw new Error('Malformed CSV: unclosed quoted field detected.');
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);

  return rows;
}

function normalizeSeverityInput(
  raw: unknown,
  fallback: ThreatSeverity
): ThreatSeverity {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'critical') return 'Critical';
  if (val === 'high') return 'High';
  if (val === 'medium' || val === 'moderate') return 'Medium';
  if (val === 'low') return 'Low';
  return fallback;
}

function normalizeCategoryInput(
  raw: unknown,
  fallback: ThreatCategory
): ThreatCategory {
  const val = String(raw ?? '').trim().toLowerCase();
  const map: Record<string, ThreatCategory> = {
    'credential exposure': 'Credential Exposure',
    credential: 'Credential Exposure',
    credentials: 'Credential Exposure',
    'data breach': 'Data Breach',
    breach: 'Data Breach',
    malware: 'Malware',
    ransomware: 'Ransomware',
    exploit: 'Exploit',
    vulnerability: 'Vulnerability',
    cve: 'Vulnerability',
    phishing: 'Phishing',
    'domain exposure': 'Domain Exposure',
    'general threat': 'General Threat',
  };
  return map[val] ?? fallback;
}

function pickField(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    for (const actualKey of Object.keys(record)) {
      if (actualKey.toLowerCase().replace(/[^a-z0-9]/g, '') === key) {
        const val = record[actualKey];
        if (val !== undefined && val !== null && String(val).trim().length > 0) {
          return String(val).trim();
        }
      }
    }
  }
  return '';
}

function extractMaskedEmail(text: string): string | undefined {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? maskEmail(match[0]) : undefined;
}

export async function analyzeUploadedFile(
  file: File,
  monitoredOrganizations: OrganizationRecord[] = []
): Promise<FileParseSuccess | FileParseError> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
    return {
      ok: false,
      error: `Unsupported file type ".${ext || 'unknown'}". Upload a CSV, JSON, or TXT file.`,
    };
  }

  if (file.size === 0) {
    return {
      ok: false,
      error: 'The selected file is empty. Please upload a file containing data.',
    };
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      ok: false,
      error: 'File exceeds the 5 MB upload size limit.',
    };
  }

  let rawContent: string;
  try {
    rawContent = await file.text();
  } catch {
    return {
      ok: false,
      error: 'Unable to read file contents in browser.',
    };
  }

  if (!rawContent.trim()) {
    return {
      ok: false,
      error: 'The uploaded file contains only whitespace and no analyzable records.',
    };
  }

  const warnings: string[] = [];
  let rawObjects: Record<string, unknown>[] = [];
  const fileType = ext.toUpperCase() as 'CSV' | 'JSON' | 'TXT';

  if (fileType === 'JSON') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawContent);
    } catch (err) {
      return {
        ok: false,
        error: `Invalid JSON format: ${err instanceof Error ? err.message : 'parse error'}.`,
      };
    }

    if (Array.isArray(parsed)) {
      rawObjects = parsed.filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' && item !== null && !Array.isArray(item)
      );
      if (rawObjects.length !== parsed.length) {
        warnings.push('Skipped non-object entries in the uploaded JSON array.');
      }
    } else if (typeof parsed === 'object' && parsed !== null) {
      const obj = parsed as Record<string, unknown>;
      const nestedArray =
        obj.threats ?? obj.records ?? obj.data ?? obj.items ?? obj.reports;
      if (Array.isArray(nestedArray)) {
        rawObjects = nestedArray.filter(
          (item): item is Record<string, unknown> =>
            typeof item === 'object' && item !== null && !Array.isArray(item)
        );
      } else {
        rawObjects = [obj];
      }
    } else {
      return {
        ok: false,
        error: 'JSON file must contain an object or an array of record objects.',
      };
    }
  } else if (fileType === 'CSV') {
    let rows: string[][];
    try {
      rows = parseCsvRows(rawContent);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Incorrect CSV formatting.',
      };
    }

    if (rows.length < 2) {
      return {
        ok: false,
        error: 'CSV file must include a header row and at least one data row.',
      };
    }

    const headers = rows[0].map((h) => h.trim());
    if (headers.some((h) => !h)) {
      warnings.push('Blank CSV column header detected and normalized.');
    }

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length !== headers.length) {
        warnings.push(
          `Row ${i + 1} has ${row.length} columns (expected ${headers.length}). Missing fields were left blank.`
        );
      }
      const entry: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        const key = h || `column_${idx + 1}`;
        entry[key] = row[idx] ?? '';
      });
      rawObjects.push(entry);
    }
  } else {
    // TXT file: split into logical threat lines/paragraphs
    const blocks = rawContent
      .split(/\r?\n\r?\n|\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length >= 6);

    if (blocks.length === 0) {
      return {
        ok: false,
        error: 'TXT file contains no readable intelligence lines (minimum 6 characters per line).',
      };
    }

    rawObjects = blocks.slice(0, 200).map((line) => ({
      title: redactSensitiveText(line).slice(0, 90),
      description: redactSensitiveText(line),
      source: `TXT Import: ${file.name}`,
    }));

    if (blocks.length > 200) {
      warnings.push('Processed the first 200 entries from the TXT file.');
    }
  }

  if (rawObjects.length === 0) {
    return {
      ok: false,
      error: 'No valid records could be extracted from the uploaded file.',
    };
  }

  const seenFingerprints = new Set<string>();
  const items: FileAnalysisItem[] = [];
  let duplicateCount = 0;
  let skippedCount = 0;
  const severityBreakdown: Record<ThreatSeverity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  let totalRisk = 0;

  const strippedKeysSet = new Set<string>();

  rawObjects.forEach((rawRecord, index) => {
    const sanitized = stripSensitiveFields(rawRecord, (k) => strippedKeysSet.add(k));
    const title = pickField(sanitized, [
      'title',
      'headline',
      'name',
      'subject',
      'alert',
      'threat',
    ]);
    const description = pickField(sanitized, [
      'description',
      'details',
      'summary',
      'message',
      'notes',
      'body',
    ]);
    const emailRaw = pickField(sanitized, [
      'email',
      'maskedemail',
      'address',
      'account',
    ]);
    const combinedText = `${title} ${description} ${emailRaw}`.trim();

    if (!combinedText) {
      skippedCount += 1;
      warnings.push(`Skipped row ${index + 1}: missing required text fields.`);
      return;
    }

    const nlp = analyzeThreatText(combinedText, monitoredOrganizations);
    const category = normalizeCategoryInput(
      pickField(sanitized, ['category', 'type', 'threattype']),
      emailRaw ? 'Credential Exposure' : nlp.detectedCategory
    );
    const severity = normalizeSeverityInput(
      pickField(sanitized, ['severity', 'risk', 'risklevel', 'priority']),
      nlp.riskLevel
    );

    const maskedEmail = emailRaw
      ? maskEmail(emailRaw)
      : extractMaskedEmail(combinedText);

    const orgField = pickField(sanitized, [
      'organization',
      'org',
      'company',
      'target',
    ]);
    const domainField = pickField(sanitized, ['domain', 'host', 'url']);
    const inferredDomain =
      domainField
        ? normalizeDomain(domainField)
        : maskedEmail?.split('@')[1] ?? 'unknown.example';
    const inferredOrg =
      orgField || nlp.matchedOrganizations[0] || 'Unassigned Organization';

    const rawDate = pickField(sanitized, ['detectiondate', 'date', 'timestamp', 'detected']);
    const parsedDate = rawDate ? normalizeIsoDate(rawDate) : null;
    if (rawDate && !parsedDate) {
      warnings.push(
        `Row ${index + 1} had invalid date "${rawDate.slice(0, 20)}"; defaulted to today.`
      );
    }
    const detectionDate = parsedDate || todayIsoDate();
    const source =
      pickField(sanitized, ['source', 'feed', 'origin']) ||
      `Imported File (${file.name})`;

    const finalTitle =
      redactSensitiveText(title) ||
      (maskedEmail
        ? `Credential Indicator: ${maskedEmail}`
        : `${category} Report #${index + 1}`);
    const finalDescription =
      redactSensitiveText(description) ||
      (maskedEmail
        ? `Imported exposure indicator for ${maskedEmail} (sensitive credentials stripped).`
        : finalTitle);

    const fingerprint = `${finalTitle.toLowerCase()}|${inferredDomain}|${maskedEmail ?? ''}`;
    const isDuplicate = seenFingerprints.has(fingerprint);
    if (isDuplicate) {
      duplicateCount += 1;
    } else {
      seenFingerprints.add(fingerprint);
    }

    severityBreakdown[severity] += 1;
    totalRisk += nlp.riskScore;

    items.push({
      rowIndex: index + 1,
      title: finalTitle,
      category,
      severity,
      riskScore: nlp.riskScore,
      organization: inferredOrg,
      domain: inferredDomain,
      detectionDate,
      source,
      description: finalDescription,
      isDuplicate,
      maskedEmail,
      keywords: nlp.extractedKeywords.slice(0, 6).map((k) => k.keyword),
    });
  });

  if (strippedKeysSet.size > 0) {
    warnings.unshift(
      `Security safeguard: stripped sensitive column(s) (${Array.from(strippedKeysSet).join(', ')}) so no raw credentials enter storage.`
    );
  }

  if (items.length === 0) {
    return {
      ok: false,
      error: 'All rows were skipped due to missing required content.',
    };
  }

  return {
    ok: true,
    report: {
      id: generateId('FILE'),
      fileName: file.name,
      fileType,
      fileSizeBytes: file.size,
      analyzedAt: new Date().toISOString(),
      totalRows: rawObjects.length,
      validRecords: items.length,
      duplicateCount,
      skippedCount,
      averageRiskScore: Math.round(totalRisk / items.length),
      severityBreakdown,
      warnings: warnings.slice(0, 8),
      items,
    },
  };
}
