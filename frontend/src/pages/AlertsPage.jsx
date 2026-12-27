import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  Loader2,
  MessageSquarePlus,
  CheckCircle2,
  SearchCode,
  ExternalLink,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { RiskBadge, StatusBadge } from '../components/RiskBadge';
import EmptyState from '../components/EmptyState';
import { api } from '../services/api';
import { useToast } from '../hooks/useToast';

const FILTER_TABS = [
  { key: 'all', label: 'All Alerts' },
  { key: 'CRITICAL', label: 'Critical', type: 'severity' },
  { key: 'HIGH', label: 'High', type: 'severity' },
  { key: 'MEDIUM', label: 'Medium', type: 'severity' },
  { key: 'investigating', label: 'Investigating', type: 'status' },
  { key: 'resolved', label: 'Resolved', type: 'status' },
];

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [counts, setCounts] = useState({});
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const { notify } = useToast();

  const loadAlerts = async (tab = activeTab) => {
    setLoading(true);
    try {
      const params = {};
      const found = FILTER_TABS.find((t) => t.key === tab);
      if (found?.type === 'severity') params.severity = found.key;
      if (found?.type === 'status') params.status = found.key;
      const res = await api.alerts(params);
      setAlerts(res.alerts || []);
      setCounts(res.counts || {});
    } catch (err) {
      notify(err.message || 'Failed to load alerts.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts(activeTab);
  }, [activeTab]);

  const handleUpdate = async (alertId, status, note = '') => {
    setUpdatingId(alertId);
    try {
      await api.updateAlertStatus(alertId, {
        ...(status ? { status } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setNoteText('');
      notify(
        status ? `Alert #${alertId} marked as ${status}.` : 'Investigation note added.',
        'success'
      );
      await loadAlerts(activeTab);
    } catch (err) {
      notify(err.message || 'Failed to update alert.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AppLayout
      title="Security Alerts"
      subtitle="Investigate flagged emails, record analyst notes, and resolve incidents"
    >
      <div className="space-y-4">
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((t) => {
            const count =
              t.key === 'all'
                ? counts.all
                : t.key === 'CRITICAL'
                  ? counts.critical
                  : t.key === 'HIGH'
                    ? counts.high
                    : t.key === 'MEDIUM'
                      ? counts.medium
                      : counts[t.key];
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors min-h-[38px] ${
                  active
                    ? 'border-navy-900 bg-navy-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t.label}
                {typeof count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Alert List */}
        {loading ? (
          <div className="card flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          </div>
        ) : alerts.length === 0 ? (
          <div className="card p-6">
            <EmptyState
              icon={BellRing}
              title="No alerts match this filter"
              description="Medium, High, and Critical email analysis findings automatically create alerts for investigation."
            />
          </div>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert) => {
              const expanded = selectedId === alert.id;
              const isBusy = updatingId === alert.id;
              return (
                <div key={alert.id} className="card p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <RiskBadge level={alert.severity} />
                        <StatusBadge status={alert.status} />
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          Risk {alert.risk_score}/100
                        </span>
                        <span className="text-xs text-slate-400">
                          #{alert.id} ·{' '}
                          {alert.created_at
                            ? new Date(alert.created_at).toLocaleString()
                            : ''}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-navy-900">{alert.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {alert.description}
                      </p>
                      <p className="text-xs text-slate-500">
                        Supplier: <strong>{alert.supplier_name}</strong> · Sender:{' '}
                        <span className="font-mono">{alert.sender_email}</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        to={`/results/${alert.analysis_id}`}
                        className="btn-secondary px-3 py-2 text-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Analysis
                      </Link>
                      <button
                        onClick={() => setSelectedId(expanded ? null : alert.id)}
                        className="btn-primary px-3 py-2 text-xs"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        {expanded ? 'Hide Notes' : `Investigate (${alert.notes?.length || 0})`}
                      </button>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    {alert.status !== 'investigating' && alert.status !== 'resolved' && (
                      <button
                        disabled={isBusy}
                        onClick={() => handleUpdate(alert.id, 'investigating')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                      >
                        <SearchCode className="h-3.5 w-3.5" />
                        Mark Investigating
                      </button>
                    )}
                    {alert.status !== 'resolved' && (
                      <button
                        disabled={isBusy}
                        onClick={() => handleUpdate(alert.id, 'resolved')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Resolved
                      </button>
                    )}
                    {alert.status === 'resolved' && (
                      <button
                        disabled={isBusy}
                        onClick={() => handleUpdate(alert.id, 'open')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Reopen Alert
                      </button>
                    )}
                  </div>

                  {/* Notes Drawer */}
                  {expanded && (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        Investigation Notes Timeline
                      </h4>
                      {(!alert.notes || alert.notes.length === 0) ? (
                        <p className="text-xs text-slate-500">
                          No investigation notes added yet. Document phone callback verification or
                          SOC escalation below.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {alert.notes.map((n) => (
                            <div
                              key={n.id}
                              className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                            >
                              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-navy-900">
                                  {n.author_name}{' '}
                                  <span className="font-normal text-slate-400">
                                    ({n.author_role})
                                  </span>
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {n.created_at
                                    ? new Date(n.created_at).toLocaleString()
                                    : ''}
                                </span>
                              </div>
                              <p className="text-slate-700 leading-relaxed">{n.note}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          placeholder="Add verification note (e.g., Called trusted supplier contact; confirmed fraud)..."
                          className="input-field flex-1 bg-white"
                        />
                        <button
                          type="button"
                          disabled={isBusy || !noteText.trim()}
                          onClick={() => handleUpdate(alert.id, null, noteText)}
                          className="btn-primary shrink-0 px-4 text-xs"
                        >
                          {isBusy ? 'Saving...' : 'Save Note'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
