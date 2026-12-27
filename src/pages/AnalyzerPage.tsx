import React, { useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageHeader,
  SeverityLabel,
  SimulatedNotice,
} from '../components/UIPrimitives';
import { analyzeThreatText } from '../services/nlpEngine';
import { NLPAnalysisResult } from '../types';
import { todayIsoDate } from '../utils/security';

const SAMPLE_REPORTS = [
  {
    label: 'Ransomware Leak Notice',
    text: 'CRITICAL urgent report: Double extortion ransomware group claims active exfiltration of customer database and employee PII from Cobalt Logistics (cobaltlogistics.example). Countdown deadline published with threats to release encrypted internal files within 24 hours.',
  },
  {
    label: 'Credential Exposure Alert',
    text: 'Stealer log notification mentions corporate SSO credentials, session cookies, and admin@technova.example login indicators circulating in an educational breach archive for TechNova Solutions.',
  },
  {
    label: 'Zero-Day Exploit Advisory',
    text: 'Urgent security advisory: actively exploited zero-day remote code execution vulnerability (CVE-EXAMPLE-2026-1041) affecting internet-facing VPN gateway appliances. Immediate patch recommended.',
  },
  {
    label: 'Low-Risk Brand Mention',
    text: 'Minor passive forum chatter noting scheduled maintenance downtime on a public documentation subdomain.',
  },
];

export const AnalyzerPage: React.FC = () => {
  const { workspace, addThreat, notify } = useApp();
  const [inputText, setInputText] = useState('');
  const [result, setResult] = useState<NLPAnalysisResult | null>(null);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyzeLocal = () => {
    setError('');
    if (inputText.trim().length < 10) {
      setError('Enter at least 10 characters of threat report text to run NLP analysis.');
      return;
    }
    const analysis = analyzeThreatText(inputText, workspace.organizations);
    setResult(analysis);
    notify(`Classified as ${analysis.detectedCategory} (${analysis.riskScore}/100).`, 'success');
  };

  const handleOptionalGeminiEnhance = async () => {
    setError('');
    if (inputText.trim().length < 10) {
      setError('Enter threat report text first before running enhanced analysis.');
      return;
    }
    const localBase = analyzeThreatText(inputText, workspace.organizations);
    setResult(localBase);
    setEnhancing(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: inputText,
          organizations: workspace.organizations.map((o) => o.name),
        }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as { error?: string };
        notify(
          errData.error ||
            'Optional server-side AI enhancement is unavailable in this environment. Displaying local rule-based NLP results.',
          'info'
        );
        return;
      }
      const data = (await response.json()) as {
        explanation?: string;
        recommendedActions?: string[];
      };
      setResult({
        ...localBase,
        explanation: data.explanation || localBase.explanation,
        recommendedActions:
          Array.isArray(data.recommendedActions) && data.recommendedActions.length > 0
            ? data.recommendedActions
            : localBase.recommendedActions,
        engine: 'Gemini Enhanced + Local NLP',
      });
      notify('Enhanced analysis completed via optional backend proxy.', 'success');
    } catch {
      notify(
        'No backend proxy reachable (expected on GitHub Pages). Using local rule-based NLP results.',
        'info'
      );
    } finally {
      setEnhancing(false);
    }
  };

  const handleSaveAsThreat = () => {
    if (!result) return;
    const matchedOrg = result.matchedOrganizations[0] || workspace.settings.defaultOrganization;
    const orgObj = workspace.organizations.find((o) => o.name === matchedOrg);
    addThreat({
      title: `NLP Flagged: ${result.detectedCategory} Report`,
      description: result.explanation,
      category: result.detectedCategory,
      organization: matchedOrg || 'Unassigned Organization',
      domain: orgObj?.domain || 'analyzed.example',
      detectionDate: todayIsoDate(),
      source: result.engine,
      sourceClassification: 'User-Imported Report',
      severity: result.riskLevel,
      confidenceScore: result.confidenceEstimate,
      status: 'Open',
      keywords: result.extractedKeywords.map((k) => k.keyword),
      recommendedActions: result.recommendedActions,
      isDemo: false,
    });
  };

  const scoreColor =
    !result
      ? '#3B82F6'
      : result.riskScore >= 75
        ? '#EF4444'
        : result.riskScore >= 50
          ? '#F59E0B'
          : result.riskScore >= 25
            ? '#06B6D4'
            : '#22C55E';

  return (
    <div>
      <PageHeader
        title="AI-Powered NLP Threat Analyzer"
        description="Analyze unstructured threat intelligence reports using our 6-step local rule-based NLP pipeline with weighted risk scoring (no API key required)."
      />

      <SimulatedNotice text="Scoring model: Threat Severity (40%) + Sensitive Data Indicators (25%) + Urgency Indicators (20%) + Organization Relevance (15%). Works 100% locally in your browser without external keys." />

      {/* Input Panel */}
      <div className="dw-surface rounded-xl p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <label
            htmlFor="nlp-report-input"
            className="text-sm font-semibold dw-text-primary"
          >
            Threat Intelligence Report Text
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_REPORTS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setInputText(sample.text);
                  setError('');
                }}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md dw-surface-subtle dw-text-secondary hover:dw-text-primary transition-colors whitespace-nowrap"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id="nlp-report-input"
          rows={6}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Paste a threat advisory, breach notification summary, malware report, or simulated intelligence snippet for NLP classification..."
          className="dw-input w-full rounded-lg px-4 py-3 text-sm leading-relaxed"
        />

        {error && (
          <p role="alert" className="mt-2 text-xs text-[#EF4444]">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs dw-text-muted font-mono tabular-nums">
            {inputText.trim().length} characters
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setInputText('');
                setResult(null);
                setError('');
              }}
              className="px-3.5 py-2 text-xs font-medium rounded-lg dw-surface-subtle dw-text-secondary hover:dw-text-primary flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
            <button
              type="button"
              onClick={handleOptionalGeminiEnhance}
              disabled={enhancing}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg dw-surface dw-text-primary hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              {enhancing ? 'Contacting Optional Proxy...' : 'Enhance with Optional Backend AI'}
            </button>
            <button
              type="button"
              onClick={handleAnalyzeLocal}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Analyze Threat
            </button>
          </div>
        </div>
      </div>

      {/* Analysis Output */}
      {result && (
        <div className="space-y-5">
          {/* Top Summary Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Risk Score Card */}
            <div className="dw-surface rounded-xl p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium dw-text-muted">Composite Risk Score</p>
                <div className="flex items-baseline gap-2 mt-2">
                  <span
                    className="font-mono text-5xl font-bold tabular-nums"
                    style={{ color: scoreColor }}
                  >
                    {result.riskScore}
                  </span>
                  <span className="font-mono text-sm dw-text-muted">/ 100</span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <SeverityLabel severity={result.riskLevel} />
                  <span className="text-xs dw-text-muted">·</span>
                  <span className="text-xs dw-text-secondary font-mono tabular-nums">
                    {result.confidenceEstimate}% confidence
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t dw-divider space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="dw-text-secondary">Detected Category</span>
                  <span className="font-semibold dw-text-primary">
                    {result.detectedCategory}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="dw-text-secondary">Urgency / Sentiment</span>
                  <span className="font-medium dw-text-primary">
                    {result.urgencyLevel} · {result.sentiment}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="dw-text-secondary">Analysis Engine</span>
                  <span className="font-mono text-[11px] text-[#06B6D4]">{result.engine}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveAsThreat}
                className="mt-5 w-full px-4 py-2 text-xs font-semibold rounded-lg bg-[#22C55E] text-white hover:opacity-90 flex items-center justify-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                Save to Threat Monitoring
              </button>
            </div>

            {/* Weighted Score Breakdown */}
            <div className="dw-surface rounded-xl p-5 lg:col-span-2 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-base font-semibold dw-text-primary">
                  Weighted Risk Model Breakdown
                </h2>
                <p className="text-xs dw-text-muted mt-0.5 mb-5">
                  Deterministic scoring: 0–24 Low · 25–49 Medium · 50–74 High · 75–100 Critical
                </p>

                <div className="space-y-4">
                  {[
                    {
                      label: 'Threat Severity Signals (40% weight)',
                      weighted: result.scoreBreakdown.threatSeverity.weighted,
                      max: 40,
                      color: '#EF4444',
                    },
                    {
                      label: 'Sensitive Data Indicators (25% weight)',
                      weighted: result.scoreBreakdown.sensitiveData.weighted,
                      max: 25,
                      color: '#F59E0B',
                    },
                    {
                      label: 'Urgency Indicators (20% weight)',
                      weighted: result.scoreBreakdown.urgencyIndicators.weighted,
                      max: 20,
                      color: '#8B5CF6',
                    },
                    {
                      label: 'Organization Relevance (15% weight)',
                      weighted: result.scoreBreakdown.orgRelevance.weighted,
                      max: 15,
                      color: '#06B6D4',
                    },
                  ].map((bar) => (
                    <div key={bar.label}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="dw-text-secondary">{bar.label}</span>
                        <span className="font-mono font-semibold dw-text-primary tabular-nums">
                          {bar.weighted} / {bar.max} pts
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-500/20 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${(bar.weighted / bar.max) * 100}%`,
                            backgroundColor: bar.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {result.matchedOrganizations.length > 0 && (
                <div className="mt-5 pt-3 border-t dw-divider text-xs">
                  <span className="dw-text-muted">Matched Monitored Organizations: </span>
                  <span className="font-semibold text-[#06B6D4]">
                    {result.matchedOrganizations.join(', ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Keywords & Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="dw-surface rounded-xl p-5">
              <h3 className="font-display text-base font-semibold dw-text-primary mb-2">
                Classification Explanation &amp; Keywords
              </h3>
              <p className="text-sm dw-text-secondary leading-relaxed mb-4">
                {result.explanation}
              </p>
              <div className="border-t dw-divider pt-4">
                <p className="text-xs font-semibold dw-text-muted mb-2">
                  Extracted Indicator Terms ({result.extractedKeywords.length})
                </p>
                {result.extractedKeywords.length === 0 ? (
                  <p className="text-xs dw-text-muted">No threat-specific keywords matched.</p>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {result.extractedKeywords.map((item, idx) => (
                      <div
                        key={`${item.keyword}-${idx}`}
                        className="flex items-center justify-between border-b dw-divider last:border-b-0 py-1.5"
                      >
                        <span className="font-mono font-semibold dw-text-primary">
                          {item.keyword}
                        </span>
                        <span className="dw-text-muted">{item.domain}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="dw-surface rounded-xl p-5">
              <h3 className="font-display text-base font-semibold dw-text-primary mb-3">
                Recommended Defensive Actions
              </h3>
              <ul className="space-y-2.5">
                {result.recommendedActions.map((action, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm dw-text-secondary">
                    <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0 mt-0.5" />
                    <span className="leading-snug">{action}</span>
                  </li>
                ))}
              </ul>
              {result.secondaryCategories.length > 0 && (
                <div className="mt-5 pt-3 border-t dw-divider text-xs dw-text-muted">
                  Secondary signals:{' '}
                  <span className="dw-text-secondary font-medium">
                    {result.secondaryCategories.join(' · ')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
