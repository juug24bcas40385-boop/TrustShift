import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MailSearch,
  Upload,
  Loader2,
  Shield,
  Sparkles,
  Landmark,
  AlertCircle,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { api } from '../services/api';
import { useToast } from '../hooks/useToast';

const INITIAL_FORM = {
  supplier_id: '',
  supplier_name: '',
  sender_email: '',
  reply_to_email: '',
  subject: '',
  body: '',
  requested_amount: '',
  previous_bank_account: '',
  new_bank_account: '',
  previous_ifsc: '',
  new_ifsc: '',
  previous_upi_id: '',
  new_upi_id: '',
};

export default function EmailAnalyzerPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [suppliers, setSuppliers] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const navigate = useNavigate();
  const { notify } = useToast();

  useEffect(() => {
    api
      .suppliers()
      .then((res) => setSuppliers(res.suppliers || []))
      .catch(() => setSuppliers([]));
  }, []);

  const selectedSupplier = suppliers.find((s) => String(s.id) === String(form.supplier_id));

  const update = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSupplierSelect = (id) => {
    const sup = suppliers.find((s) => String(s.id) === String(id));
    setForm((prev) => ({
      ...prev,
      supplier_id: id,
      supplier_name: sup ? sup.name : prev.supplier_name,
    }));
  };

  const handleLoadExample = () => {
    setForm({
      ...INITIAL_FORM,
      supplier_name: selectedSupplier?.name || 'Meridian Supplies Pvt Ltd',
      supplier_id: selectedSupplier ? String(selectedSupplier.id) : '',
      sender_email: 'accounts@merid1an-supplies.com',
      reply_to_email: 'meridian.billing.update@gmail.com',
      subject: 'Urgent: Updated Bank Account Details for ₹50,000 Payment',
      body:
        'Dear Accounts Team,\n\nWe have updated our bank account due to an internal audit. ' +
        'Please send all future payments including this month’s ₹50,000 invoice to our new account:\n' +
        'Account No: 987654321012\nIFSC: ICIC0009911\nUPI ID: meridianpay@okicici\n\n' +
        'Please process this payment urgently today and do not call our office line as I am traveling.\n\nRegards,\nAccounts Department',
      requested_amount: '50000',
      previous_bank_account: selectedSupplier ? '' : '123456789012',
      new_bank_account: '987654321012',
      previous_ifsc: selectedSupplier ? '' : 'HDFC0001234',
      new_ifsc: 'ICIC0009911',
      previous_upi_id: selectedSupplier ? '' : 'meridian@okhdfcbank',
      new_upi_id: 'meridianpay@okicici',
    });
    setErrors({});
    notify('Example scenario loaded. Click "Analyze Email" to run live detection.', 'info');
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const parsed = await api.parseEmailFile(file);
      setForm((prev) => ({
        ...prev,
        sender_email: parsed.sender_email || prev.sender_email,
        reply_to_email: parsed.reply_to_email || prev.reply_to_email,
        subject: parsed.subject || prev.subject,
        body: parsed.body || prev.body,
      }));
      notify(parsed.notice || 'Email file parsed safely as plain text.', 'success');
    } catch (err) {
      notify(err.message || 'Could not parse file.', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);
    try {
      const result = await api.analyzeEmail({
        ...form,
        supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      });
      notify(
        `Analysis complete — Risk Level: ${result.risk_level} (${result.risk_score}/100)`,
        result.risk_level === 'CRITICAL' || result.risk_level === 'HIGH' ? 'warning' : 'success'
      );
      navigate(`/results/${result.id}`, { state: { result } });
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      notify(err.message || 'Failed to analyze email.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Email Analyzer"
      subtitle="Inspect suspicious payment requests against trusted supplier records and AI models"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadExample}
            className="btn-secondary px-3 py-2 text-xs sm:text-sm"
          >
            <Sparkles className="h-4 w-4 text-brand-600" />
            <span className="hidden sm:inline">Load Example Scenario</span>
            <span className="sm:hidden">Example</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".eml,.txt"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="btn-secondary px-3 py-2 text-xs sm:text-sm"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Import .eml / .txt</span>
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Email Metadata & Supplier Baseline */}
        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <MailSearch className="h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-sm font-bold text-navy-900">Email Details &amp; Supplier Link</h2>
              <p className="text-xs text-slate-500">
                Link a registered supplier to automatically compare against verified domain and
                banking records.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="an-supplier-select" className="label-text">
                Registered Supplier (Optional)
              </label>
              <select
                id="an-supplier-select"
                value={form.supplier_id}
                onChange={(e) => handleSupplierSelect(e.target.value)}
                className="input-field"
              >
                <option value="">— Select saved supplier or type manually —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.domain ? `(${s.domain})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="an-supplier-name" className="label-text">
                Supplier Name
              </label>
              <input
                id="an-supplier-name"
                type="text"
                value={form.supplier_name}
                onChange={(e) => update('supplier_name', e.target.value)}
                placeholder="e.g., Apex Logistics Pvt Ltd"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="an-sender" className="label-text">
                Sender Email *
              </label>
              <input
                id="an-sender"
                type="email"
                value={form.sender_email}
                onChange={(e) => update('sender_email', e.target.value)}
                placeholder="accounts@supplier.com"
                className="input-field"
                required
              />
              {errors.sender_email && (
                <p className="mt-1 text-xs text-red-600">{errors.sender_email}</p>
              )}
            </div>

            <div>
              <label htmlFor="an-reply-to" className="label-text">
                Reply-To Email
              </label>
              <input
                id="an-reply-to"
                type="email"
                value={form.reply_to_email}
                onChange={(e) => update('reply_to_email', e.target.value)}
                placeholder="Optional (if different from sender)"
                className="input-field"
              />
              {errors.reply_to_email && (
                <p className="mt-1 text-xs text-red-600">{errors.reply_to_email}</p>
              )}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="an-subject" className="label-text">
                Email Subject *
              </label>
              <input
                id="an-subject"
                type="text"
                value={form.subject}
                onChange={(e) => update('subject', e.target.value)}
                placeholder="e.g., Updated bank account details for Invoice INV-2026-09"
                className="input-field"
                required
              />
              {errors.subject && <p className="mt-1 text-xs text-red-600">{errors.subject}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="an-body" className="label-text">
                Email Body *
              </label>
              <textarea
                id="an-body"
                rows={7}
                value={form.body}
                onChange={(e) => update('body', e.target.value)}
                placeholder="Paste the full email text here. TrustShift treats all content as untrusted data and never opens links."
                className="input-field resize-y font-sans leading-relaxed"
                required
              />
              {errors.body && <p className="mt-1 text-xs text-red-600">{errors.body}</p>}
            </div>

            <div>
              <label htmlFor="an-amount" className="label-text">
                Requested Payment Amount (Optional)
              </label>
              <input
                id="an-amount"
                type="number"
                step="0.01"
                min="0"
                value={form.requested_amount}
                onChange={(e) => update('requested_amount', e.target.value)}
                placeholder="Auto-extracted from text if blank"
                className="input-field"
              />
              {errors.requested_amount && (
                <p className="mt-1 text-xs text-red-600">{errors.requested_amount}</p>
              )}
            </div>
          </div>

          {selectedSupplier && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Shield className="h-3.5 w-3.5 text-emerald-600" />
                Trusted baseline loaded for {selectedSupplier.name}:
              </span>
              {selectedSupplier.domain && <span>Domain: {selectedSupplier.domain}</span>}
              {selectedSupplier.has_bank_account && (
                <span className="font-mono">
                  A/C: {selectedSupplier.trusted_bank_account_masked}
                </span>
              )}
              {selectedSupplier.has_ifsc && (
                <span className="font-mono">IFSC: {selectedSupplier.trusted_ifsc_masked}</span>
              )}
              {selectedSupplier.has_upi_id && (
                <span className="font-mono">UPI: {selectedSupplier.trusted_upi_masked}</span>
              )}
            </div>
          )}
        </div>

        {/* Optional Explicit Payment Details Comparison */}
        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Landmark className="h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-sm font-bold text-navy-900">
                Payment Details Comparison (Optional)
              </h2>
              <p className="text-xs text-slate-500">
                Supply previous trusted and incoming values explicitly, or leave incoming fields
                blank to let TrustShift extract them automatically from the email body.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="an-prev-acc" className="label-text">
                Previous Trusted Bank Account
              </label>
              <input
                id="an-prev-acc"
                type="text"
                value={form.previous_bank_account}
                onChange={(e) => update('previous_bank_account', e.target.value)}
                placeholder={
                  selectedSupplier?.has_bank_account
                    ? `Using saved (${selectedSupplier.trusted_bank_account_masked})`
                    : 'e.g., 123456789012'
                }
                className="input-field font-mono"
              />
            </div>
            <div>
              <label htmlFor="an-new-acc" className="label-text">
                New / Incoming Bank Account
              </label>
              <input
                id="an-new-acc"
                type="text"
                value={form.new_bank_account}
                onChange={(e) => update('new_bank_account', e.target.value)}
                placeholder="Auto-extracted if present in email"
                className="input-field font-mono"
              />
            </div>

            <div>
              <label htmlFor="an-prev-ifsc" className="label-text">
                Previous Trusted IFSC
              </label>
              <input
                id="an-prev-ifsc"
                type="text"
                value={form.previous_ifsc}
                onChange={(e) => update('previous_ifsc', e.target.value.toUpperCase())}
                placeholder={
                  selectedSupplier?.has_ifsc
                    ? `Using saved (${selectedSupplier.trusted_ifsc_masked})`
                    : 'e.g., HDFC0001234'
                }
                className="input-field font-mono uppercase"
              />
            </div>
            <div>
              <label htmlFor="an-new-ifsc" className="label-text">
                New / Incoming IFSC
              </label>
              <input
                id="an-new-ifsc"
                type="text"
                value={form.new_ifsc}
                onChange={(e) => update('new_ifsc', e.target.value.toUpperCase())}
                placeholder="e.g., ICIC0009911"
                className="input-field font-mono uppercase"
              />
            </div>

            <div>
              <label htmlFor="an-prev-upi" className="label-text">
                Previous Trusted UPI ID
              </label>
              <input
                id="an-prev-upi"
                type="text"
                value={form.previous_upi_id}
                onChange={(e) => update('previous_upi_id', e.target.value)}
                placeholder={
                  selectedSupplier?.has_upi_id
                    ? `Using saved (${selectedSupplier.trusted_upi_masked})`
                    : 'e.g., supplier@okhdfcbank'
                }
                className="input-field font-mono"
              />
            </div>
            <div>
              <label htmlFor="an-new-upi" className="label-text">
                New / Incoming UPI ID
              </label>
              <input
                id="an-new-upi"
                type="text"
                value={form.new_upi_id}
                onChange={(e) => update('new_upi_id', e.target.value)}
                placeholder="e.g., newpay@okicici"
                className="input-field font-mono"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            Sensitive bank details are masked in saved reports and never logged in plaintext.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setForm(INITIAL_FORM);
                setErrors({});
              }}
              className="btn-secondary"
            >
              Clear Form
            </button>
            <button type="submit" disabled={submitting} className="btn-primary px-6">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <MailSearch className="h-4 w-4" />
                  Analyze Email
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </AppLayout>
  );
}
