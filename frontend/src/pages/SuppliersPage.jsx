import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Plus,
  Search,
  Pencil,
  Trash2,
  History,
  X,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { RiskBadge, StatusBadge } from '../components/RiskBadge';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { api } from '../services/api';
import { useToast } from '../hooks/useToast';

const EMPTY_FORM = {
  name: '',
  contact_email: '',
  domain: '',
  trusted_bank_account: '',
  trusted_ifsc: '',
  trusted_upi_id: '',
  typical_payment_amount: '',
  currency: 'INR',
  contact_phone: '',
  notes: '',
  status: 'verified',
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [historySupplier, setHistorySupplier] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const { notify } = useToast();

  const loadSuppliers = async (q = search) => {
    setLoading(true);
    try {
      const res = await api.suppliers(q.trim());
      setSuppliers(res.suppliers || []);
    } catch (err) {
      notify(err.message || 'Failed to load suppliers.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers('');
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      name: sup.name || '',
      contact_email: sup.contact_email || '',
      domain: sup.domain || '',
      // Leave sensitive financial inputs blank when editing so they aren't exposed; only overwrite if entered
      trusted_bank_account: '',
      trusted_ifsc: '',
      trusted_upi_id: '',
      typical_payment_amount:
        sup.typical_payment_amount != null ? String(sup.typical_payment_amount) : '',
      currency: sup.currency || 'INR',
      contact_phone: sup.contact_phone || '',
      notes: sup.notes || '',
      status: sup.status || 'verified',
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const openHistory = async (sup) => {
    setHistoryLoading(true);
    setHistorySupplier({ ...sup, history: null });
    try {
      const detail = await api.getSupplier(sup.id);
      setHistorySupplier(detail);
    } catch (err) {
      notify(err.message || 'Could not load supplier history.', 'error');
      setHistorySupplier(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    setSaving(true);
    try {
      if (editing) {
        await api.updateSupplier(editing.id, form);
        notify(`Supplier "${form.name}" updated.`, 'success');
      } else {
        await api.createSupplier(form);
        notify(`Supplier "${form.name}" added securely.`, 'success');
      }
      setModalOpen(false);
      await loadSuppliers();
    } catch (err) {
      if (err.fields) setFieldErrors(err.fields);
      notify(err.message || 'Failed to save supplier.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteSupplier(deleteTarget.id);
      notify(`Deleted supplier "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      await loadSuppliers();
    } catch (err) {
      notify(err.message || 'Failed to delete supplier.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      title="Supplier Management"
      subtitle="Verified vendor records & masked payment baselines"
      actions={
        <button onClick={openAdd} className="btn-primary px-3 py-2 text-xs sm:text-sm">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Add Supplier</span>
          <span className="sm:hidden">Add</span>
        </button>
      }
    >
      <div className="space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadSuppliers();
          }}
          className="card flex flex-col gap-3 p-4 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search suppliers by name, domain, or email..."
              className="input-field pl-10"
            />
          </div>
          <button type="submit" className="btn-secondary">
            Search
          </button>
        </form>

        <div className="card overflow-hidden">
          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : suppliers.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Building2}
                title="No trusted suppliers registered"
                description="Add your vendors with verified domains, bank accounts, IFSC, and UPI IDs to detect unauthorized changes automatically."
                action={
                  <button onClick={openAdd} className="btn-primary text-xs">
                    <Plus className="h-4 w-4" /> Add First Supplier
                  </button>
                }
              />
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Supplier</th>
                      <th className="px-5 py-3">Trusted Domain</th>
                      <th className="px-5 py-3">Masked Bank / IFSC</th>
                      <th className="px-5 py-3">Typical Payment</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {suppliers.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-navy-900">{s.name}</p>
                          <p className="text-xs text-slate-500">{s.contact_email || '—'}</p>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                          {s.domain || '—'}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                          <div>{s.trusted_bank_account_masked || 'No A/C'}</div>
                          <div className="text-[11px] text-slate-400">
                            {s.trusted_ifsc_masked || 'No IFSC'}
                            {s.trusted_upi_masked ? ` · ${s.trusted_upi_masked}` : ''}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                          {s.typical_payment_amount != null
                            ? `${s.currency} ${Number(s.typical_payment_amount).toLocaleString()}`
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={s.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openHistory(s)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                              title="View History"
                            >
                              <History className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openEdit(s)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                              title="Edit Supplier"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(s)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              title="Delete Supplier"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet cards */}
              <div className="divide-y divide-slate-100 lg:hidden">
                {suppliers.map((s) => (
                  <div key={s.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-navy-900">{s.name}</p>
                        <p className="truncate font-mono text-xs text-slate-500">
                          {s.domain || s.contact_email || 'No domain'}
                        </p>
                      </div>
                      <StatusBadge status={s.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 font-mono text-[11px] text-slate-600">
                      <span>A/C: {s.trusted_bank_account_masked || '—'}</span>
                      <span>IFSC: {s.trusted_ifsc_masked || '—'}</span>
                      <span className="col-span-2">UPI: {s.trusted_upi_masked || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-medium text-slate-600">
                        {s.typical_payment_amount != null
                          ? `Typical: ${s.currency} ${Number(s.typical_payment_amount).toLocaleString()}`
                          : 'No typical amount'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openHistory(s)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                        >
                          History
                        </button>
                        <button
                          onClick={() => openEdit(s)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-700"
                          aria-label={`Edit ${s.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(s)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600"
                          aria-label={`Delete ${s.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-navy-900">
                  {editing ? 'Edit Supplier Record' : 'Add Trusted Supplier'}
                </h2>
                <p className="text-xs text-slate-500">
                  {editing
                    ? 'Leave bank, IFSC, or UPI blank to keep existing masked records unchanged.'
                    : 'Stored account numbers are masked across the interface for security.'}
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text">Supplier Name *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                    required
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
                  )}
                </div>
                <div>
                  <label className="label-text">Contact Email</label>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                    placeholder="billing@supplier.com"
                    className="input-field"
                  />
                  {fieldErrors.contact_email && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.contact_email}</p>
                  )}
                </div>
                <div>
                  <label className="label-text">Official Domain</label>
                  <input
                    type="text"
                    value={form.domain}
                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                    placeholder="supplier.com"
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label className="label-text">Verification Phone</label>
                  <input
                    type="text"
                    value={form.contact_phone}
                    onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                    placeholder="+91 98XXXXXX10"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">
                    Trusted Bank Account {editing?.has_bank_account ? '(Keep blank to retain)' : ''}
                  </label>
                  <input
                    type="text"
                    value={form.trusted_bank_account}
                    onChange={(e) =>
                      setForm({ ...form, trusted_bank_account: e.target.value })
                    }
                    placeholder={
                      editing?.trusted_bank_account_masked || 'Enter digits only'
                    }
                    className="input-field font-mono"
                  />
                  {fieldErrors.trusted_bank_account && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.trusted_bank_account}
                    </p>
                  )}
                </div>
                <div>
                  <label className="label-text">
                    Trusted IFSC {editing?.has_ifsc ? '(Keep blank to retain)' : ''}
                  </label>
                  <input
                    type="text"
                    value={form.trusted_ifsc}
                    onChange={(e) =>
                      setForm({ ...form, trusted_ifsc: e.target.value.toUpperCase() })
                    }
                    placeholder={editing?.trusted_ifsc_masked || 'HDFC0001234'}
                    className="input-field font-mono uppercase"
                  />
                  {fieldErrors.trusted_ifsc && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.trusted_ifsc}</p>
                  )}
                </div>
                <div>
                  <label className="label-text">
                    Trusted UPI ID {editing?.has_upi_id ? '(Keep blank to retain)' : ''}
                  </label>
                  <input
                    type="text"
                    value={form.trusted_upi_id}
                    onChange={(e) => setForm({ ...form, trusted_upi_id: e.target.value })}
                    placeholder={editing?.trusted_upi_masked || 'supplier@okhdfcbank'}
                    className="input-field font-mono"
                  />
                  {fieldErrors.trusted_upi_id && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.trusted_upi_id}</p>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="label-text">Typical Payment</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.typical_payment_amount}
                      onChange={(e) =>
                        setForm({ ...form, typical_payment_amount: e.target.value })
                      }
                      placeholder="50000"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Currency</label>
                    <select
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      className="input-field px-2"
                    >
                      <option value="INR">INR</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label-text">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="input-field"
                  >
                    <option value="verified">Verified</option>
                    <option value="pending">Pending Verification</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Internal Notes</label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Verified via phone callback"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      {editing ? 'Update Supplier' : 'Save Supplier'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier History Modal */}
      {historySupplier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-navy-900">
                  {historySupplier.name} — History
                </h2>
                <p className="text-xs text-slate-500">
                  Past analyses, detected payment-detail changes, and alerts
                </p>
              </div>
              <button
                onClick={() => setHistorySupplier(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {historyLoading || !historySupplier.history ? (
              <div className="flex h-36 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
              </div>
            ) : (
              <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Payment Detail Changes ({historySupplier.history.payment_changes.length})
                  </h3>
                  {historySupplier.history.payment_changes.length === 0 ? (
                    <p className="text-xs text-slate-500">No payment changes recorded.</p>
                  ) : (
                    <div className="space-y-2">
                      {historySupplier.history.payment_changes.map((c) => (
                        <div
                          key={c.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                        >
                          <span className="font-semibold capitalize text-navy-900">
                            {c.field_name.replace('_', ' ')} ({c.change_type.replace('_', ' ')})
                          </span>
                          <span className="font-mono text-slate-600">
                            {c.previous_value_masked || 'none'} →{' '}
                            <strong className="text-red-700">{c.new_value_masked}</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Email Analyses ({historySupplier.history.analyses.length})
                  </h3>
                  {historySupplier.history.analyses.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No emails have been analyzed for this supplier yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {historySupplier.history.analyses.map((a) => (
                        <Link
                          key={a.id}
                          to={`/results/${a.id}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-navy-900">{a.subject}</p>
                            <p className="text-slate-500">
                              Score {a.risk_score}/100 ·{' '}
                              {a.created_at ? new Date(a.created_at).toLocaleDateString() : ''}
                            </p>
                          </div>
                          <RiskBadge level={a.risk_level} />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Supplier Record?"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Existing analysis history will remain preserved.`}
        confirmLabel="Delete Supplier"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppLayout>
  );
}
