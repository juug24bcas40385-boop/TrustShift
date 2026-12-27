import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Building,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const ROLES = ['Finance Analyst', 'Security Analyst', 'Administrator'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    company_name: '',
    password: '',
    confirm_password: '',
    role: 'Finance Analyst',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const update = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const validateClient = () => {
    const errs = {};
    if (form.full_name.trim().length < 2) errs.full_name = 'Enter your full name.';
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid work email address.';
    if (form.company_name.trim().length < 2) errs.company_name = 'Enter your company name.';
    if (
      form.password.length < 8 ||
      !/[A-Z]/.test(form.password) ||
      !/[a-z]/.test(form.password) ||
      !/[0-9]/.test(form.password)
    ) {
      errs.password = 'Use 8+ characters with uppercase, lowercase, and a number.';
    }
    if (form.confirm_password !== form.password) {
      errs.confirm_password = 'Passwords do not match.';
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError('');
    const errs = validateClient();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      await register({
        ...form,
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        company_name: form.company_name.trim(),
      });
      notify('Account created successfully. Please log in.', 'success', 5000);
      navigate('/login', { replace: true });
    } catch (err) {
      setGeneralError(err.message || 'Registration failed.');
      if (err.fields) setFieldErrors(err.fields);
    } finally {
      setSubmitting(false);
    }
  };

  const pwChecks = [
    { label: '8+ characters', ok: form.password.length >= 8 },
    { label: 'Uppercase', ok: /[A-Z]/.test(form.password) },
    { label: 'Lowercase', ok: /[a-z]/.test(form.password) },
    { label: 'Number', ok: /[0-9]/.test(form.password) },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Side brand panel */}
      <div className="hidden bg-navy-900 p-12 text-white lg:flex lg:w-[40%] lg:flex-col lg:justify-between">
        <div>
          <Link to="/">
            <Logo light />
          </Link>
          <h2 className="mt-12 text-3xl font-extrabold leading-tight tracking-tight">
            Create Your Organization’s Fraud Defense Workspace.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Register as a Finance Analyst, Security Analyst, or Administrator to manage verified
            suppliers, analyze suspicious payment emails, and track resolved incidents.
          </p>
        </div>
        <div className="space-y-3 text-xs text-slate-300">
          {[
            'Passwords hashed with scrypt — never stored in plaintext',
            'Role-based access controls and full audit logging',
            'Duplicate work email registration automatically blocked',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-lg">
          <div className="mb-6 flex justify-center lg:hidden">
            <Link to="/">
              <Logo />
            </Link>
          </div>

          <div className="card p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
                Create an Account
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Start protecting supplier payments with TrustShift.
              </p>
            </div>

            {generalError && (
              <div
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                role="alert"
              >
                {generalError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className="label-text">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-name"
                      type="text"
                      value={form.full_name}
                      onChange={(e) => update('full_name', e.target.value)}
                      placeholder="Varsha K N"
                      className="input-field pl-10"
                      required
                    />
                  </div>
                  {fieldErrors.full_name && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.full_name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-company" className="label-text">
                    Company Name
                  </label>
                  <div className="relative">
                    <Building className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-company"
                      type="text"
                      value={form.company_name}
                      onChange={(e) => update('company_name', e.target.value)}
                      placeholder="Acme Industries"
                      className="input-field pl-10"
                      required
                    />
                  </div>
                  {fieldErrors.company_name && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.company_name}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="label-text">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    placeholder="you@company.com"
                    className="input-field pl-10"
                    required
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-role" className="label-text">
                  Role
                </label>
                <select
                  id="reg-role"
                  value={form.role}
                  onChange={(e) => update('role', e.target.value)}
                  className="input-field"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                {fieldErrors.role && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.role}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-password" className="label-text">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) => update('password', e.target.value)}
                      placeholder="Strong password"
                      className="input-field pl-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-confirm" className="label-text">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.confirm_password}
                      onChange={(e) => update('confirm_password', e.target.value)}
                      placeholder="Re-enter password"
                      className="input-field pl-10"
                      required
                    />
                  </div>
                  {fieldErrors.confirm_password && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.confirm_password}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-0.5">
                {pwChecks.map((c) => (
                  <span
                    key={c.label}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      c.ok
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.ok ? '✓ ' : ''}
                    {c.label}
                  </span>
                ))}
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full mt-2">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  <>
                    Create Account
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
