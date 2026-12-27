import React, { useEffect, useState } from 'react';
import {
  Download,
  FileBarChart2,
  Loader2,
  BrainCircuit,
  ShieldAlert,
  Landmark,
  UserX,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import AppLayout from '../components/AppLayout';
import EmptyState from '../components/EmptyState';
import { api } from '../services/api';
import { useToast } from '../hooks/useToast';

export default function ReportsPage() {
  const [data, setData] = useState(null);
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const { notify } = useToast();

  const loadReports = async (m = month) => {
    setLoading(true);
    try {
      const res = await api.reports(m);
      setData(res);
    } catch (err) {
      notify(err.message || 'Failed to load reports.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports(month);
  }, [month]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await api.exportReportsCsv(month);
      notify('CSV report exported safely.', 'success');
    } catch (err) {
      notify(err.message || 'CSV export failed.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const summary = data?.summary || {};
  const riskDist = data?.risk_distribution || [];
  const monthly = data?.monthly_trends || [];
  const paymentBreakdown = data?.payment_change_breakdown || [];
  const mlStatus = data?.ml_status;
  const metrics = mlStatus?.metrics;
  const hasRiskData = riskDist.some((r) => r.value > 0);

  return (
    <AppLayout
      title="Reports & Analytics"
      subtitle="Aggregated detection statistics, CSV export, and ML evaluation metrics"
      actions={
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input-field min-h-[38px] w-32 py-1.5 text-xs sm:w-40"
            aria-label="Filter report by month"
          >
            <option value="">All Months</option>
            {(data?.available_months || []).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="btn-primary px-3 py-2 text-xs sm:text-sm"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      }
    >
      {loading && !data ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Emails Analyzed
                </span>
                <FileBarChart2 className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">
                {summary.total_emails_analyzed ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Avg risk score: {summary.average_risk_score ?? 0}/100
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Payment Changes
                </span>
                <Landmark className="h-4 w-4 text-orange-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">
                {summary.fraudulent_payment_changes ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Flagged beneficiary updates</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Impersonation
                </span>
                <UserX className="h-4 w-4 text-red-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">
                {summary.supplier_impersonation_attempts ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Domain / reply-to spoofing</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  High / Critical
                </span>
                <ShieldAlert className="h-4 w-4 text-red-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">
                {summary.high_critical_alerts ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.resolved_alerts ?? 0} alert(s) resolved
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="card p-5 lg:col-span-7">
              <h2 className="text-sm font-bold text-navy-900">Monthly Detection Trends</h2>
              <p className="mb-4 text-xs text-slate-500">
                Total analyzed vs payment changes &amp; impersonation attempts
              </p>
              {monthly.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthly} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="total" name="Total" fill="#2563EB" radius={[4, 4, 0, 0]} />
                      <Bar
                        dataKey="payment_changes"
                        name="Payment Changes"
                        fill="#EA580C"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="impersonation"
                        name="Impersonation"
                        fill="#DC2626"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={FileBarChart2}
                  title="No monthly data yet"
                  description="Monthly trends populate automatically as emails are analyzed."
                />
              )}
            </div>

            <div className="card p-5 lg:col-span-5">
              <h2 className="text-sm font-bold text-navy-900">Risk Distribution</h2>
              <p className="mb-4 text-xs text-slate-500">
                Proportion of analyzed emails by risk severity
              </p>
              {hasRiskData ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={riskDist.filter((r) => r.value > 0)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {riskDist
                          .filter((r) => r.value > 0)
                          .map((r) => (
                            <Cell key={r.name} fill={r.color} />
                          ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={ShieldAlert}
                  title="No risk distribution data"
                  description="Analyze emails to view the severity breakdown."
                />
              )}
            </div>
          </div>

          {/* Payment Field Breakdown */}
          <div className="card p-5">
            <h2 className="text-sm font-bold text-navy-900">
              Detected Payment-Detail Changes by Field
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {paymentBreakdown.map((item) => (
                <div
                  key={item.field}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <span className="text-sm font-medium text-slate-700">{item.field}</span>
                  <span className="text-lg font-extrabold text-navy-900">{item.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ML Evaluation Metrics Card (Transparent Disclosure) */}
          <div className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <BrainCircuit className="h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-sm font-bold text-navy-900">
                  Machine Learning Model Evaluation
                </h2>
                <p className="text-xs text-slate-500">
                  Real held-out evaluation metrics saved by{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5">python -m ml.train</code>
                </p>
              </div>
            </div>

            {!mlStatus?.trained || !metrics ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                ML model has not been trained yet. Detection currently relies solely on transparent
                rule-based heuristics. Run{' '}
                <code className="rounded bg-white px-1.5 py-0.5 text-xs">python -m ml.train</code>{' '}
                inside the backend folder to train and evaluate Logistic Regression, Random Forest,
                and Multinomial Naive Bayes.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-blue-950">
                  <strong>Dataset:</strong> {metrics.dataset_label} ({metrics.train_samples} train /{' '}
                  {metrics.test_samples} held-out test samples). <strong>Note:</strong>{' '}
                  {metrics.disclaimer}
                </div>

                {/* Comparison Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Model</th>
                        <th className="px-4 py-2.5">Accuracy</th>
                        <th className="px-4 py-2.5">Precision</th>
                        <th className="px-4 py-2.5">Recall</th>
                        <th className="px-4 py-2.5">F1-Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Object.entries(metrics.model_comparison || {}).map(([name, m]) => (
                        <tr
                          key={name}
                          className={
                            name === metrics.selected_model ? 'bg-blue-50/40 font-semibold' : ''
                          }
                        >
                          <td className="px-4 py-2.5 text-navy-900">
                            {name}
                            {name === metrics.selected_model && (
                              <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                ACTIVE
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">{(m.accuracy * 100).toFixed(1)}%</td>
                          <td className="px-4 py-2.5">{(m.precision * 100).toFixed(1)}%</td>
                          <td className="px-4 py-2.5">{(m.recall * 100).toFixed(1)}%</td>
                          <td className="px-4 py-2.5">{(m.f1_score * 100).toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Confusion Matrix */}
                {metrics.selected_metrics?.confusion_matrix && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Confusion Matrix ({metrics.selected_model} — Held-Out Test Split)
                    </h3>
                    <div className="grid max-w-sm grid-cols-3 gap-2 text-center text-xs">
                      <div />
                      <div className="font-semibold text-slate-500">Pred Legit</div>
                      <div className="font-semibold text-slate-500">Pred BEC</div>
                      <div className="flex items-center font-semibold text-slate-500">
                        Actual Legit
                      </div>
                      <div className="rounded-lg bg-emerald-100 p-2.5 font-mono font-bold text-emerald-900">
                        TN: {metrics.selected_metrics.confusion_matrix[0][0]}
                      </div>
                      <div className="rounded-lg bg-amber-100 p-2.5 font-mono font-bold text-amber-900">
                        FP: {metrics.selected_metrics.confusion_matrix[0][1]}
                      </div>
                      <div className="flex items-center font-semibold text-slate-500">
                        Actual BEC
                      </div>
                      <div className="rounded-lg bg-red-100 p-2.5 font-mono font-bold text-red-900">
                        FN: {metrics.selected_metrics.confusion_matrix[1][0]}
                      </div>
                      <div className="rounded-lg bg-emerald-100 p-2.5 font-mono font-bold text-emerald-900">
                        TP: {metrics.selected_metrics.confusion_matrix[1][1]}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
