import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BrainCircuit,
  Printer,
  BellRing,
  MailCheck,
  Landmark,
  Loader2,
  Activity,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import RiskGauge from '../components/RiskGauge';
import { RiskBadge, StatusBadge } from '../components/RiskBadge';
import { api } from '../services/api';
import { useToast } from '../hooks/useToast';

function ComparisonBadge({ status }) {
  if (status === 'mismatch') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
        <XCircle className="h-3.5 w-3.5" /> Mismatch
      </span>
    );
  }
  if (status === 'matched') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" /> Matched
      </span>
    );
  }
  if (status === 'unverified_new') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
        <AlertTriangle className="h-3.5 w-3.5" /> Unverified New
      </span>
    );
  }
  return <span className="text-xs text-slate-400">Not present</span>;
}

export default function AnalysisResultsPage() {
  const { id } = useParams();
  const location = useLocation();
  const [result, setResult] = useState(location.state?.result || null);
  const [loading, setLoading] = useState(!location.state?.result);
  const { notify } = useToast();

  useEffect(() => {
    if (result && String(result.id) === String(id)) return;
    setLoading(true);
    api
      .getAnalysis(id)
      .then((data) => setResult(data))
      .catch((err) => notify(err.message || 'Analysis record not found.', 'error'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <AppLayout title="Fraud Detection Results">
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      </AppLayout>
    );
  }

  if (!result) {
    return (
      <AppLayout title="Fraud Detection Results">
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-600">Analysis record could not be loaded.</p>
          <Link to="/analyze" className="btn-primary mt-4 text-sm">
            Analyze New Email
          </Link>
        </div>
      </AppLayout>
    );
  }

  const sv = result.sender_verification || {};
  const pc = result.payment_comparison || {};
  const comparisons = pc.comparisons || {};
  const ml = result.content_analysis?.ml_result || {};
  const behavior = result.behavior_analysis || {};
  const indicators = result.indicators || [];
  const recommendations = result.recommendations || [];
  const alertId = result.generated_alert_id || result.alert_id || result.alerts?.[0]?.id;

  return (
    <AppLayout
      title="Fraud Detection Results"
      subtitle={`Analysis #${result.id} · ${result.subject}`}
      actions={
        <div className="flex items-center gap-2 no-print">
          <Link to="/analyze" className="btn-secondary px-3 py-2 text-xs sm:text-sm">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">New Analysis</span>
          </Link>
          <button
            onClick={() => window.print()}
            className="btn-secondary px-3 py-2 text-xs sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Print Report</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Top Risk Summary Card */}
        <div className="card p-5 sm:p-6">
          <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
            <div className="flex shrink-0 flex-col items-center">
              <RiskGauge score={result.risk_score} level={result.risk_level} />
              <div className="mt-2">
                <RiskBadge level={result.risk_level} />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Detection Summary
                </span>
                <StatusBadge status={result.status} />
                {result.payment_change_detected && (
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                    Payment Change Flagged
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-navy-900 sm:text-xl">{result.subject}</h2>
              <p className="text-sm leading-relaxed text-slate-600">{result.summary}</p>

              {/* Transparent score decomposition */}
              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Rule-Based Score
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-navy-900">
                    {result.rule_score} <span className="text-xs font-medium text-slate-500">pts</span>
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    ML Contribution
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-brand-700">
                    +{result.ml_score_contribution}{' '}
                    <span className="text-xs font-medium text-slate-500">pts</span>
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Total Risk Score
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-navy-900">
                    {result.risk_score} <span className="text-xs font-medium text-slate-500">/ 100</span>
                  </p>
                </div>
              </div>

              {alertId && (
                <div className="pt-2 no-print">
                  <Link
                    to="/alerts"
                    className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                  >
                    <BellRing className="h-3.5 w-3.5" />
                    Open Linked Security Alert (#{alertId})
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recommended Actions */}
        <div
          className={`rounded-xl border p-5 ${
            result.risk_level === 'CRITICAL' || result.risk_level === 'HIGH'
              ? 'border-red-200 bg-red-50/70'
              : result.risk_level === 'MEDIUM'
                ? 'border-amber-200 bg-amber-50/70'
                : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert
              className={`h-5 w-5 ${
                result.risk_level === 'CRITICAL' || result.risk_level === 'HIGH'
                  ? 'text-red-600'
                  : result.risk_level === 'MEDIUM'
                    ? 'text-amber-600'
                    : 'text-emerald-600'
              }`}
            />
            <h3 className="text-sm font-bold text-navy-900">Recommended Actions</h3>
          </div>
          <ul className="space-y-2 text-sm text-slate-800">
            {recommendations.map((rec, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Suspicious Indicators */}
        <div className="card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                Suspicious Indicators ({indicators.length})
              </h3>
              <p className="text-xs text-slate-500">
                Exact factors contributing to the risk score (deduplicated to avoid double-counting)
              </p>
            </div>
          </div>

          {indicators.length === 0 ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              No suspicious payment-detail changes, sender anomalies, or BEC phrases were detected.
            </div>
          ) : (
            <div className="space-y-3">
              {indicators.map((ind, idx) => (
                <div
                  key={ind.code || idx}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-start"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-navy-900">{ind.title}</p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            ind.source_type === 'ml_model'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {ind.source_type === 'ml_model' ? 'ML Model' : 'Rule Heuristic'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{ind.detail}</p>
                    </div>
                  </div>
                  <span className="shrink-0 self-start rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-navy-900">
                    +{ind.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sender Verification & Payment Comparison */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Sender Verification */}
          <div className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <MailCheck className="h-5 w-5 text-brand-600" />
              <h3 className="text-sm font-bold text-navy-900">Sender Verification Results</h3>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex flex-col justify-between gap-1 border-b border-slate-100 pb-2.5 sm:flex-row">
                <dt className="text-xs font-semibold uppercase text-slate-500">Sender Email</dt>
                <dd className="break-all font-mono text-xs text-navy-900">{sv.sender_email || result.sender_email}</dd>
              </div>
              <div className="flex flex-col justify-between gap-1 border-b border-slate-100 pb-2.5 sm:flex-row">
                <dt className="text-xs font-semibold uppercase text-slate-500">Reply-To Email</dt>
                <dd className="break-all font-mono text-xs text-navy-900">
                  {sv.reply_to_email || 'Same as sender / not set'}
                </dd>
              </div>
              <div className="flex flex-col justify-between gap-1 border-b border-slate-100 pb-2.5 sm:flex-row">
                <dt className="text-xs font-semibold uppercase text-slate-500">Trusted Domain</dt>
                <dd className="font-mono text-xs text-navy-900">
                  {sv.trusted_domain || 'No registered supplier domain'}
                </dd>
              </div>
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {[
                { label: 'Reply-To Mismatch', flagged: sv.reply_to_mismatch },
                { label: 'Domain Mismatch', flagged: sv.domain_mismatch },
                { label: 'Lookalike Domain', flagged: sv.lookalike_domain },
                { label: 'Free-Mail Spoof', flagged: sv.free_provider_spoof },
              ].map((chk) => (
                <div
                  key={chk.label}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 font-medium ${
                    chk.flagged
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {chk.flagged ? (
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">{chk.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Payment Detail Comparison */}
          <div className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Landmark className="h-5 w-5 text-brand-600" />
              <h3 className="text-sm font-bold text-navy-900">Payment-Detail Comparison</h3>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              Baseline source:{' '}
              <strong className="capitalize">
                {(pc.baseline_source || 'none').replace(/_/g, ' ')}
              </strong>{' '}
              (all sensitive values masked)
            </p>
            <div className="space-y-3">
              {[
                { key: 'bank_account', label: 'Bank Account' },
                { key: 'ifsc', label: 'IFSC Code' },
                { key: 'upi_id', label: 'UPI ID' },
              ].map(({ key, label }) => {
                const c = comparisons[key] || {};
                return (
                  <div
                    key={key}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-bold text-navy-900">{label}</span>
                      <ComparisonBadge status={c.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <div>
                        <span className="block text-[10px] font-sans font-semibold uppercase text-slate-400">
                          Previous Trusted
                        </span>
                        <span className="text-slate-700">{c.previous_masked || '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-sans font-semibold uppercase text-slate-400">
                          Incoming Email
                        </span>
                        <span
                          className={
                            c.status === 'mismatch' ? 'font-bold text-red-700' : 'text-slate-700'
                          }
                        >
                          {c.new_masked || '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ML Model Output & Payment Behavior */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-brand-600" />
              <h3 className="text-sm font-bold text-navy-900">ML Text Classifier Output</h3>
            </div>
            <div className="space-y-2 text-xs text-slate-600">
              <p>
                Mode:{' '}
                <strong className="text-navy-900">
                  {result.ml_mode === 'trained_model'
                    ? `Trained Model (${result.ml_model_name || ml.model_name || 'Scikit-learn'})`
                    : 'Rule-Only Fallback (Model Untrained)'}
                </strong>
              </p>
              <p>
                Predicted Class:{' '}
                <strong className="uppercase text-navy-900">
                  {result.ml_prediction || 'unavailable'}
                </strong>
              </p>
              {result.ml_probability !== null && result.ml_probability !== undefined && (
                <p>
                  BEC/Phishing Probability:{' '}
                  <strong className="text-navy-900">
                    {(result.ml_probability * 100).toFixed(1)}%
                  </strong>
                </p>
              )}
              <p className="rounded-lg bg-slate-50 p-3 leading-relaxed text-slate-500">
                {ml.note ||
                  'Rule-based heuristic scoring and ML probability are reported separately for full transparency.'}
              </p>
            </div>
          </div>

          <div className="card p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-5 w-5 text-brand-600" />
              <h3 className="text-sm font-bold text-navy-900">Payment Behavior Analysis</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <span className="block text-[10px] font-semibold uppercase text-slate-400">
                  Requested Amount
                </span>
                <span className="mt-1 block text-sm font-bold text-navy-900">
                  {behavior.effective_amount != null
                    ? `${behavior.currency || 'INR'} ${Number(
                        behavior.effective_amount
                      ).toLocaleString()}`
                    : 'Not specified'}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <span className="block text-[10px] font-semibold uppercase text-slate-400">
                  Typical Supplier Amount
                </span>
                <span className="mt-1 block text-sm font-bold text-navy-900">
                  {behavior.typical_payment_amount != null
                    ? `${behavior.currency || 'INR'} ${Number(
                        behavior.typical_payment_amount
                      ).toLocaleString()}`
                    : 'No baseline'}
                </span>
              </div>
            </div>
            {behavior.amount_ratio != null && (
              <p
                className={`mt-3 rounded-lg p-3 text-xs font-medium ${
                  behavior.unusual_amount
                    ? 'bg-orange-50 text-orange-800 border border-orange-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                Requested amount is <strong>{behavior.amount_ratio}x</strong> the typical supplier
                payment baseline.
              </p>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
