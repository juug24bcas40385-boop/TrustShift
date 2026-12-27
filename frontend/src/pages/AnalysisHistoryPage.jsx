import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Search, Loader2, MailSearch } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { RiskBadge, StatusBadge } from '../components/RiskBadge';
import EmptyState from '../components/EmptyState';
import { api } from '../services/api';
import { useToast } from '../hooks/useToast';

export default function AnalysisHistoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState('');
  const [search, setSearch] = useState('');
  const { notify } = useToast();

  const load = async (q = search, risk = riskFilter) => {
    setLoading(true);
    try {
      const params = {};
      if (q.trim()) params.q = q.trim();
      if (risk) params.risk_level = risk;
      const res = await api.analysisHistory(params);
      setItems(res.analyses || []);
    } catch (err) {
      notify(err.message || 'Failed to load analysis history.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [riskFilter]);

  return (
    <AppLayout
      title="Analysis History"
      subtitle="Searchable archive of all inspected emails and fraud-risk reports"
      actions={
        <Link to="/analyze" className="btn-primary px-3 py-2 text-xs sm:text-sm">
          <MailSearch className="h-4 w-4" />
          <span className="hidden sm:inline">Analyze Email</span>
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load();
            }}
            className="relative flex-1"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by subject, sender, or supplier..."
              className="input-field pl-10"
            />
          </form>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="">All Risk Levels</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        <div className="card overflow-hidden">
          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={History}
                title="No matching analyses found"
                description="Analyze an email or adjust your search filters."
                action={
                  <Link to="/analyze" className="btn-primary text-xs">
                    Analyze Email
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Subject</th>
                      <th className="px-5 py-3">Supplier</th>
                      <th className="px-5 py-3">Sender</th>
                      <th className="px-5 py-3">Risk</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="max-w-xs truncate px-5 py-3.5 font-medium text-navy-900">
                          {item.subject}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{item.supplier_name}</td>
                        <td className="max-w-[180px] truncate px-5 py-3.5 font-mono text-xs text-slate-500">
                          {item.sender_email}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <RiskBadge level={item.risk_level} />
                            <span className="text-xs font-bold text-slate-600">
                              {item.risk_score}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={`/results/${item.id}`}
                            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                          >
                            Open →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-100 md:hidden">
                {items.map((item) => (
                  <div key={item.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-navy-900">{item.subject}</p>
                      <RiskBadge level={item.risk_level} />
                    </div>
                    <p className="truncate font-mono text-xs text-slate-500">{item.sender_email}</p>
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-slate-500">
                        {item.supplier_name} · {item.risk_score}/100
                      </span>
                      <Link to={`/results/${item.id}`} className="font-semibold text-brand-600">
                        View →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
