import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MailSearch,
  ShieldAlert,
  Landmark,
  Building2,
  ArrowRight,
  BellRing,
  Loader2,
  BrainCircuit,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import AppLayout from '../components/AppLayout';
import { RiskBadge, StatusBadge } from '../components/RiskBadge';
import EmptyState from '../components/EmptyState';
import { api } from '../services/api';
import { useToast } from '../hooks/useToast';

function KpiCard({ title, value, icon: Icon, accent = 'blue', subtext }) {
  const palette = {
    blue: 'bg-blue-50 text-brand-600 ring-blue-100',
    red: 'bg-red-50 text-red-600 ring-red-100',
    orange: 'bg-orange-50 text-orange-600 ring-orange-100',
    green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
            {value}
          </p>
          {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${palette[accent]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { notify } = useToast();

  const loadStats = async () => {
    setLoading(true);
    try {
      const res = await api.dashboardStats();
      setData(res);
    } catch (err) {
      notify(err.message || 'Failed to load dashboard metrics.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const kpis = data?.kpis || {
    total_emails_analyzed: 0,
    high_risk_emails: 0,
    payment_changes_detected: 0,
    verified_suppliers: 0,
    total_suppliers: 0,
    open_alerts: 0,
  };
  const trends = data?.trends || [];
  const riskDist = data?.risk_distribution || [];
  const classStats = data?.classification_stats || [];
  const recentActivity = data?.recent_activity || [];
  const recentAlerts = data?.recent_alerts || [];
  const mlStatus = data?.ml_status;
  const hasRiskData = riskDist.some((d) => d.value > 0);
  const hasClassData = classStats.some((d) => d.count > 0);

  return (
    <AppLayout
      title="Security Dashboard"
      subtitle="Real-time overview derived directly from analyzed email records"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={loadStats}
            className="btn-secondary px-3 py-2 text-xs sm:text-sm"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link to="/analyze" className="btn-primary px-3 py-2 text-xs sm:text-sm">
            <MailSearch className="h-4 w-4" />
            <span className="hidden sm:inline">Analyze Email</span>
          </Link>
        </div>
      }
    >
      {loading && !data ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* ML Status Disclosure Banner */}
          {mlStatus && (
            <div
              className={`flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                mlStatus.trained
                  ? mlStatus.is_synthetic_starter
                    ? 'border-blue-200 bg-blue-50/70 text-blue-950'
                    : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                  : 'border-amber-200 bg-amber-50/80 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-3">
                <BrainCircuit className="mt-0.5 h-5 w-5 shrink-0 opacity-80" />
                <div className="text-xs leading-relaxed sm:text-sm">
                  {mlStatus.trained ? (
                    <>
                      <span className="font-semibold">
                        ML Engine Active: {mlStatus.selected_model}
                      </span>{' '}
                      {mlStatus.is_synthetic_starter
                        ? '— Trained on the synthetic starter BEC dataset (80 samples). For production accuracy, retrain using your organization’s labelled email corpus.'
                        : `— Trained on ${mlStatus.dataset_label}.`}
                    </>
                  ) : (
                    <>
                      <span className="font-semibold">ML Model Not Yet Trained</span> — Currently
                      operating in transparent rule-based heuristic mode. Run{' '}
                      <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs">
                        python -m ml.train
                      </code>{' '}
                      to enable ML classification.
                    </>
                  )}
                </div>
              </div>
              <Link
                to="/reports"
                className="shrink-0 text-xs font-semibold underline underline-offset-2 hover:opacity-80"
              >
                View Model Metrics
              </Link>
            </div>
          )}

          {/* KPI Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Total Emails Analyzed"
              value={kpis.total_emails_analyzed}
              icon={MailSearch}
              accent="blue"
              subtext="Stored in SQLite database"
            />
            <KpiCard
              title="High-Risk Emails"
              value={kpis.high_risk_emails}
              icon={ShieldAlert}
              accent="red"
              subtext={`${kpis.open_alerts} open alert(s)`}
            />
            <KpiCard
              title="Payment Changes Detected"
              value={kpis.payment_changes_detected}
              icon={Landmark}
              accent="orange"
              subtext="Bank, IFSC, or UPI anomalies"
            />
            <KpiCard
              title="Verified Suppliers"
              value={kpis.verified_suppliers}
              icon={Building2}
              accent="green"
              subtext={`${kpis.total_suppliers} total registered`}
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Trends */}
            <div className="card p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-navy-900">Fraud Detection Trends</h2>
                  <p className="text-xs text-slate-500">
                    Daily analyzed emails vs high/critical risk detections
                  </p>
                </div>
              </div>
              {trends.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trends} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        name="Total Analyzed"
                        stroke="#2563EB"
                        fill="#DBEAFE"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="high_critical"
                        name="High / Critical"
                        stroke="#DC2626"
                        fill="#FEE2E2"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={MailSearch}
                  title="No trend data yet"
                  description="Analyze your first email to start tracking fraud detection trends."
                  action={
                    <Link to="/analyze" className="btn-primary text-xs">
                      Analyze First Email
                    </Link>
                  }
                />
              )}
            </div>

            {/* Risk Distribution */}
            <div className="card p-5 lg:col-span-5">
              <h2 className="text-sm font-bold text-navy-900">Risk Distribution</h2>
              <p className="mb-4 text-xs text-slate-500">Breakdown by risk category</p>
              {hasRiskData ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={riskDist.filter((d) => d.value > 0)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {riskDist
                          .filter((d) => d.value > 0)
                          .map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="-mt-6 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                    {riskDist.map((d) => (
                      <span key={d.name} className="inline-flex items-center gap-1.5 text-slate-600">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: d.color }}
                        />
                        {d.name}: <strong>{d.value}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={ShieldAlert}
                  title="No risk records"
                  description="Risk distribution will appear once emails are analyzed."
                />
              )}
            </div>
          </div>

          {/* Classification Chart + Recent Alerts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="card p-5 lg:col-span-6">
              <h2 className="text-sm font-bold text-navy-900">Email Classification Statistics</h2>
              <p className="mb-4 text-xs text-slate-500">
                ML model text classifications vs rule-only assessments
              </p>
              {hasClassData ? (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={classStats}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Bar dataKey="count" name="Emails" fill="#1E2F4D" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={BrainCircuit}
                  title="No classifications recorded"
                  description="Run an email analysis to see ML vs rule-only counts."
                />
              )}
            </div>

            <div className="card p-5 lg:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-navy-900">Recent Security Alerts</h2>
                  <p className="text-xs text-slate-500">Latest incidents requiring review</p>
                </div>
                <Link
                  to="/alerts"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {recentAlerts.length > 0 ? (
                <div className="space-y-3">
                  {recentAlerts.map((alert) => (
                    <Link
                      key={alert.id}
                      to={`/alerts`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {alert.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          Supplier: {alert.supplier_name} · Score {alert.risk_score}/100
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <RiskBadge level={alert.severity} />
                        <StatusBadge status={alert.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={BellRing}
                  title="No security alerts"
                  description="Medium, High, and Critical findings automatically generate alerts here."
                />
              )}
            </div>
          </div>

          {/* Recent Activity Table / Mobile Cards */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-navy-900">Recent Activity</h2>
                <p className="text-xs text-slate-500">Latest analyzed supplier emails</p>
              </div>
              <Link
                to="/history"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                Full history <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {recentActivity.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={MailSearch}
                  title="No emails analyzed yet"
                  description="Submit a suspicious supplier email in the Email Analyzer to view results here."
                  action={
                    <Link to="/analyze" className="btn-primary text-xs">
                      Go to Email Analyzer
                    </Link>
                  }
                />
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Email Subject</th>
                        <th className="px-5 py-3">Supplier</th>
                        <th className="px-5 py-3">Risk Level</th>
                        <th className="px-5 py-3">Detection Date</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentActivity.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="max-w-xs truncate px-5 py-3.5 font-medium text-navy-900">
                            {item.subject}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">{item.supplier_name}</td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <RiskBadge level={item.risk_level} />
                              <span className="text-xs font-semibold text-slate-500">
                                {item.risk_score}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                            {item.created_at
                              ? new Date(item.created_at).toLocaleString()
                              : '—'}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Link
                              to={`/results/${item.id}`}
                              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                            >
                              View details →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {recentActivity.map((item) => (
                    <div key={item.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-navy-900 leading-snug">
                          {item.subject}
                        </p>
                        <RiskBadge level={item.risk_level} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{item.supplier_name}</span>
                        <span>·</span>
                        <span>Score {item.risk_score}/100</span>
                        <span>·</span>
                        <StatusBadge status={item.status} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-400">
                          {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                        </span>
                        <Link
                          to={`/results/${item.id}`}
                          className="text-xs font-semibold text-brand-600"
                        >
                          View details →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
