import {
  NLPAnalysisResult,
  OrganizationRecord,
  ThreatCategory,
  ThreatSeverity,
} from '../types';
import { redactSensitiveText } from '../utils/security';

interface KeywordGroup {
  domain: string;
  category: ThreatCategory;
  severityWeight: number;
  terms: string[];
}

const KEYWORD_GROUPS: KeywordGroup[] = [
  {
    domain: 'Credentials',
    category: 'Credential Exposure',
    severityWeight: 28,
    terms: [
      'credential',
      'credentials',
      'password',
      'passwords',
      'combo list',
      'combolist',
      'stealer log',
      'infostealer',
      'login',
      'logins',
      'session cookie',
      'token leak',
      'api key',
      'ssh key',
      'account takeover',
      'exposed email',
      'leaked account',
    ],
  },
  {
    domain: 'Breaches',
    category: 'Data Breach',
    severityWeight: 32,
    terms: [
      'breach',
      'data breach',
      'database dump',
      'sql dump',
      'exfiltration',
      'exfiltrated',
      'customer records',
      'pii',
      'leaked database',
      'stolen data',
      'dump',
      'compromised database',
      'data leak',
      'records exposed',
    ],
  },
  {
    domain: 'Ransomware',
    category: 'Ransomware',
    severityWeight: 38,
    terms: [
      'ransomware',
      'ransom',
      'double extortion',
      'encrypted files',
      'decryptor',
      'leak site',
      'lockbit',
      'blackcat',
      'extortion',
      'negotiation portal',
      'ransom note',
    ],
  },
  {
    domain: 'Malware',
    category: 'Malware',
    severityWeight: 26,
    terms: [
      'malware',
      'trojan',
      'loader',
      'botnet',
      'backdoor',
      'rat',
      'keylogger',
      'spyware',
      'dropper',
      'c2 server',
      'command and control',
      'payload',
      'worm',
      'ransomware dropper',
    ],
  },
  {
    domain: 'Exploits',
    category: 'Exploit',
    severityWeight: 34,
    terms: [
      'exploit',
      'zero-day',
      '0-day',
      'rce',
      'remote code execution',
      'privilege escalation',
      'poc',
      'proof of concept',
      'sql injection',
      'sqli',
      'command injection',
      'buffer overflow',
      'deserialization',
      'actively exploited',
    ],
  },
  {
    domain: 'Vulnerabilities',
    category: 'Vulnerability',
    severityWeight: 22,
    terms: [
      'vulnerability',
      'cve',
      'cvss',
      'misconfiguration',
      'patch',
      'advisory',
      'outdated software',
      'open port',
      'unauthenticated',
      'security flaw',
      'ssrf',
      'xss',
      'csrf',
      'weak encryption',
    ],
  },
  {
    domain: 'Phishing',
    category: 'Phishing',
    severityWeight: 20,
    terms: [
      'phishing',
      'spear phishing',
      'lookalike domain',
      'typosquatting',
      'credential harvesting',
      'spoofed',
      'fake login',
      'social engineering',
      'malicious link',
      'impersonation',
    ],
  },
  {
    domain: 'Domain Exposure',
    category: 'Domain Exposure',
    severityWeight: 18,
    terms: [
      'subdomain',
      'exposed domain',
      'dns hijack',
      's3 bucket',
      'public bucket',
      'exposed panel',
      'admin panel',
      'vpn portal',
      'certificate',
      'directory listing',
    ],
  },
];

const SENSITIVE_DATA_TERMS = [
  'password',
  'hash',
  'token',
  'api key',
  'private key',
  'ssh',
  'ssn',
  'pii',
  'financial',
  'credit card',
  'bank',
  'medical',
  'health record',
  'employee data',
  'customer database',
  'source code',
  'internal document',
  'email',
  'username',
  'cookie',
  'admin',
  'root',
  'domain controller',
];

const URGENCY_TERMS = [
  'critical',
  'urgent',
  'immediate',
  'actively exploited',
  'active exploitation',
  'imminent',
  'deadline',
  'countdown',
  'hours',
  'for sale',
  'leaking',
  'published',
  'ongoing',
  'severe',
  'emergency',
  'confirmed',
  'zero-day',
  '0-day',
  'compromised',
  'widespread',
];

const RECOMMENDATIONS_BY_CATEGORY: Record<ThreatCategory, string[]> = {
  'Credential Exposure': [
    'Force password resets and revoke active session tokens for potentially affected accounts.',
    'Verify multi-factor authentication (MFA) enforcement across VPN, SSO, and email portals.',
    'Audit authentication logs for anomalous IP addresses or impossible-travel logins.',
    'Notify internal identity teams and add indicators to defensive monitoring rules.',
  ],
  'Data Breach': [
    'Activate incident response triage to validate whether any reported datasets match internal schemas.',
    'Restrict access to sensitive repositories, rotate database credentials, and preserve forensic logs.',
    'Assess regulatory and privacy notification obligations with legal and compliance teams.',
    'Review data loss prevention (DLP) policies and outbound egress alerts.',
  ],
  Ransomware: [
    'Isolate potentially impacted endpoints and verify offline immutable backups are intact.',
    'Audit perimeter access points (VPN, RDP, exposed services) and enforce network segmentation.',
    'Block associated indicator hashes and domains in endpoint detection and firewall policies.',
    'Review incident response playbook and executive escalation contacts immediately.',
  ],
  Malware: [
    'Deploy updated endpoint detection signatures and quarantine flagged binaries for safe analysis.',
    'Block known command-and-control (C2) domains and review outbound DNS/proxy logs.',
    'Confirm operating systems, browsers, and email attachments filters are fully patched.',
    'Check persistence mechanisms (scheduled tasks, startup keys, unfamiliar services).',
  ],
  Exploit: [
    'Inventory internet-facing services matching the referenced software or protocol immediately.',
    'Apply vendor security patches or deploy temporary WAF/firewall virtual patching rules.',
    'Enable enhanced logging for suspicious request patterns and privilege escalation attempts.',
    'Test exploitability only within authorized, isolated staging environments.',
  ],
  Vulnerability: [
    'Map affected software versions across your asset inventory and prioritize by exposure level.',
    'Schedule remediation patches according to CVSS severity and public exposure.',
    'Apply least-privilege network controls if a patch is not yet available.',
    'Re-scan remediated systems to confirm closure.',
  ],
  Phishing: [
    'Block identified lookalike domains and sender addresses at email and DNS gateways.',
    'Issue a concise employee security advisory highlighting the lure characteristics.',
    'Verify DMARC, SPF, and DKIM email authentication policies are enforced.',
    'Inspect mail logs to identify users who may have clicked or submitted details.',
  ],
  'Domain Exposure': [
    'Audit exposed subdomains, cloud storage buckets, and public admin panels immediately.',
    'Disable public listing or restrict administrative interfaces behind VPN/zero-trust access.',
    'Decommission unused DNS records to prevent subdomain takeover risks.',
    'Update external attack surface monitoring inventories.',
  ],
  'General Threat': [
    'Correlate mentioned indicators with internal SIEM and log management records.',
    'Document the intelligence report and assign an analyst for initial triage.',
    'Monitor relevant organizational domains and brand keywords for follow-up activity.',
  ],
};

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'have',
  'has',
  'was',
  'were',
  'are',
  'but',
  'not',
  'into',
  'about',
  'after',
  'over',
  'been',
  'will',
  'their',
  'there',
  'they',
  'them',
  'which',
  'would',
  'could',
  'should',
  'under',
  'some',
  'such',
]);

/**
 * Step-by-step deterministic NLP threat intelligence analyzer.
 * Scoring model:
 * - Threat severity: 40%
 * - Sensitive data indicators: 25%
 * - Urgency indicators: 20%
 * - Organization relevance: 15%
 */
export function analyzeThreatText(
  rawText: string,
  monitoredOrganizations: OrganizationRecord[] = []
): NLPAnalysisResult {
  // Step 1: Preprocessing & normalization (plus credential redaction for safety)
  const sanitized = redactSensitiveText(rawText);
  const preprocessedText = sanitized
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

  const normalizedTokens = preprocessedText
    .replace(/[^a-z0-9@._-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  // Step 2: Keyword extraction across 8 threat domains
  const extractedKeywords: { keyword: string; domain: string }[] = [];
  const categoryScores = new Map<ThreatCategory, number>();
  const matchedDomains = new Set<string>();
  const seenKeywords = new Set<string>();
  let maxSeveritySignal = 0;

  for (const group of KEYWORD_GROUPS) {
    let groupHits = 0;
    for (const term of group.terms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(preprocessedText)) {
        groupHits += 1;
        matchedDomains.add(group.domain);
        if (!seenKeywords.has(term)) {
          seenKeywords.add(term);
          extractedKeywords.push({ keyword: term, domain: group.domain });
        }
      }
    }
    if (groupHits > 0) {
      const score = group.severityWeight + (groupHits - 1) * 10;
      categoryScores.set(group.category, score);
      if (group.severityWeight > maxSeveritySignal) {
        maxSeveritySignal = group.severityWeight;
      }
    }
  }

  // Also detect CVE pattern or email/domain patterns
  const cveMatches = preprocessedText.match(/cve-(?:example-)?\d{4}-\d{4,7}/gi);
  if (cveMatches) {
    for (const cve of cveMatches.slice(0, 3)) {
      if (!seenKeywords.has(cve)) {
        seenKeywords.add(cve);
        extractedKeywords.push({ keyword: cve.toUpperCase(), domain: 'Vulnerabilities' });
      }
    }
    categoryScores.set('Vulnerability', (categoryScores.get('Vulnerability') ?? 20) + 14);
  }

  // Step 3: Threat category classification
  const sortedCategories = Array.from(categoryScores.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  const detectedCategory: ThreatCategory =
    sortedCategories.length > 0 ? sortedCategories[0][0] : 'General Threat';
  const secondaryCategories = sortedCategories
    .slice(1, 3)
    .map(([category]) => category);

  // Step 4: Weighted Risk Scoring (0-100)
  // 4a. Threat Severity (40%)
  const severityHitsScore =
    sortedCategories.length > 0
      ? Math.min(100, Math.round(maxSeveritySignal * 2.1 + sortedCategories[0][1] * 0.6))
      : 18;
  const severityWeighted = Math.round((severityHitsScore / 100) * 40);

  // 4b. Sensitive Data Indicators (25%)
  let sensitiveHits = 0;
  for (const term of SENSITIVE_DATA_TERMS) {
    if (preprocessedText.includes(term)) {
      sensitiveHits += 1;
    }
  }
  const hasEmailPattern = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(rawText);
  if (hasEmailPattern) sensitiveHits += 1;
  const sensitiveRaw = Math.min(100, sensitiveHits * 22);
  const sensitiveWeighted = Math.round((sensitiveRaw / 100) * 25);

  // 4c. Urgency Indicators (20%)
  let urgencyHits = 0;
  for (const term of URGENCY_TERMS) {
    if (preprocessedText.includes(term)) {
      urgencyHits += 1;
    }
  }
  const hasExclamation = (rawText.match(/!/g) || []).length > 0;
  if (hasExclamation) urgencyHits += 0.5;
  const urgencyRaw = Math.min(100, Math.round(urgencyHits * 26));
  const urgencyWeighted = Math.round((urgencyRaw / 100) * 20);

  // 4d. Organization Relevance (15%)
  const matchedOrganizations: string[] = [];
  for (const org of monitoredOrganizations) {
    const orgName = org.name.toLowerCase();
    const orgDomain = org.domain.toLowerCase();
    const orgEmailDomain = org.emailDomain.toLowerCase();
    if (
      (orgName && preprocessedText.includes(orgName)) ||
      (orgDomain && preprocessedText.includes(orgDomain)) ||
      (orgEmailDomain && preprocessedText.includes(orgEmailDomain))
    ) {
      matchedOrganizations.push(org.name);
    }
  }
  const mentionsGenericOrg = /\b(organization|company|corporate|enterprise|internal|employees|customers|client|portal|domain|vpn|sso|network)\b/i.test(
    preprocessedText
  );
  const orgRaw =
    matchedOrganizations.length > 0
      ? 100
      : hasEmailPattern || mentionsGenericOrg
        ? 55
        : 20;
  const orgWeighted = Math.round((orgRaw / 100) * 15);

  const riskScore = Math.max(
    0,
    Math.min(100, severityWeighted + sensitiveWeighted + urgencyWeighted + orgWeighted)
  );

  // Step 5: Risk level classification
  const riskLevel: ThreatSeverity =
    riskScore >= 75
      ? 'Critical'
      : riskScore >= 50
        ? 'High'
        : riskScore >= 25
          ? 'Medium'
          : 'Low';

  const urgencyLevel: NLPAnalysisResult['urgencyLevel'] =
    urgencyRaw >= 75
      ? 'Critical'
      : urgencyRaw >= 50
        ? 'Elevated'
        : urgencyRaw >= 25
          ? 'Moderate'
          : 'Low';

  const sentiment: NLPAnalysisResult['sentiment'] =
    riskScore >= 75
      ? 'Alarming'
      : urgencyRaw >= 50
        ? 'Urgent'
        : riskScore >= 25
          ? 'Cautionary'
          : 'Neutral';

  const confidenceEstimate = Math.min(
    96,
    Math.max(
      42,
      45 +
        extractedKeywords.length * 6 +
        (matchedOrganizations.length > 0 ? 10 : 0) +
        (normalizedTokens.length >= 12 ? 8 : 0)
    )
  );

  // Step 6: Explanation & Defensive Actions
  const explanationParts: string[] = [];
  explanationParts.push(
    `The text was classified as ${detectedCategory} with a composite risk score of ${riskScore}/100 (${riskLevel} severity).`
  );
  if (extractedKeywords.length > 0) {
    const preview = extractedKeywords
      .slice(0, 6)
      .map((k) => `"${k.keyword}"`)
      .join(', ');
    explanationParts.push(
      `Extracted ${extractedKeywords.length} threat indicator keyword${extractedKeywords.length === 1 ? '' : 's'} across ${matchedDomains.size} domain${matchedDomains.size === 1 ? '' : 's'} including ${preview}.`
    );
  } else {
    explanationParts.push(
      'No specialized high-risk threat keywords were detected; the report defaulted to General Threat baseline scoring.'
    );
  }
  if (matchedOrganizations.length > 0) {
    explanationParts.push(
      `Direct relevance detected for monitored organization${matchedOrganizations.length > 1 ? 's' : ''}: ${matchedOrganizations.join(', ')}.`
    );
  }
  if (sensitiveHits > 0) {
    explanationParts.push(
      `Sensitive data exposure signals contributed ${sensitiveWeighted}/25 points to the final score.`
    );
  }
  if (urgencyHits > 0) {
    explanationParts.push(
      `Urgency indicators (${urgencyLevel.toLowerCase()} level) contributed ${urgencyWeighted}/20 points.`
    );
  }

  return {
    preprocessedText,
    normalizedTokens: normalizedTokens.slice(0, 40),
    detectedCategory,
    secondaryCategories,
    extractedKeywords,
    sentiment,
    urgencyLevel,
    riskScore,
    riskLevel,
    confidenceEstimate,
    scoreBreakdown: {
      threatSeverity: { raw: severityHitsScore, weighted: severityWeighted, max: 40 },
      sensitiveData: { raw: sensitiveRaw, weighted: sensitiveWeighted, max: 25 },
      urgencyIndicators: { raw: urgencyRaw, weighted: urgencyWeighted, max: 20 },
      orgRelevance: { raw: orgRaw, weighted: orgWeighted, max: 15 },
    },
    matchedOrganizations,
    explanation: explanationParts.join(' '),
    recommendedActions: RECOMMENDATIONS_BY_CATEGORY[detectedCategory],
    engine: 'Local Rule-Based NLP',
  };
}
