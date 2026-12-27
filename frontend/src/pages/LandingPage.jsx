import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  ShieldCheck,
  Landmark,
  MailWarning,
  BrainCircuit,
  FileCheck2,
  Activity,
  ArrowRight,
  Menu,
  X,
  CheckCircle2,
  Lock,
  Layers,
  AlertTriangle,
  Eye,
  TrendingUp,
} from 'lucide-react';
import Logo from '../components/Logo';

const FEATURES = [
  {
    icon: Landmark,
    title: 'Payment Detail Change Detection',
    desc: 'Extracts and compares bank account numbers, IFSC codes, and UPI IDs against verified supplier baselines. Never auto-approves updated financial details.',
  },
  {
    icon: MailWarning,
    title: 'Sender & Reply-To Verification',
    desc: 'Detects domain mismatches, reply-to redirection, free-email impersonation, and lookalike typosquatting domains using homoglyph and edit-distance checks.',
  },
  {
    icon: BrainCircuit,
    title: 'Hybrid NLP & ML Classification',
    desc: 'Combines explainable rule-based BEC phrase detection with a transparent scikit-learn TF-IDF classifier — clearly separating heuristic scores from ML output.',
  },
  {
    icon: Activity,
    title: 'Payment Behavior Analysis',
    desc: 'Flags unusual payment amounts compared to supplier history, sudden instruction changes, and high-pressure urgency tactics before funds are released.',
  },
  {
    icon: FileCheck2,
    title: 'Explainable Risk Reports',
    desc: 'Every alert breaks down exact contributing risk factors (0–100 scale, deduplicated to avoid double-counting) with actionable finance verification steps.',
  },
  {
    icon: Lock,
    title: 'Enterprise Security Controls',
    desc: 'Built with scrypt password hashing, session hardening, CSRF protection, rate limiting, masked financial details, audit logging, and safe CSV export.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Ingest Email & Context',
    desc: 'Finance analysts paste an email or safely import a .eml/.txt file and link it to a registered supplier.',
  },
  {
    step: '02',
    title: 'Compare Trusted Baselines',
    desc: 'TrustShift extracts bank account, IFSC, and UPI values and compares them against verified supplier records.',
  },
  {
    step: '03',
    title: 'Analyze Identity & Text',
    desc: 'Sender/reply-to verification, lookalike domain detection, NLP phrase checks, and ML classification run together.',
  },
  {
    step: '04',
    title: 'Alert & Investigate',
    desc: 'Risky requests generate an explainable risk score, security alert, and investigation timeline before payout.',
  },
];

const TECH_STACK = [
  { group: 'Frontend', items: ['React.js', 'Tailwind CSS', 'Recharts', 'Lucide Icons'] },
  { group: 'Backend', items: ['Python', 'Flask', 'REST APIs', 'SQLAlchemy'] },
  { group: 'AI / ML', items: ['Scikit-learn', 'TF-IDF', 'Logistic Regression', 'Random Forest'] },
  { group: 'Security & Data', items: ['SQLite', 'scrypt Hashing', 'CSRF & Rate Limiting', 'Audit Logs'] },
];

export default function LandingPage() {
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div id="home" className="min-h-screen bg-white text-slate-900 overflow-x-hidden">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#home" className="shrink-0">
            <Logo />
          </a>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
            <a href="#home" className="text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors">
              Home
            </a>
            <a href="#features" className="text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors">
              How It Works
            </a>
            <a href="#about" className="text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors">
              About
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link to="/login" className="btn-secondary px-4 py-2 text-sm">
              Login
            </Link>
            <Link to="/register" className="btn-primary px-4 py-2 text-sm">
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            onClick={() => setMobileMenu((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile dropdown */}
        {mobileMenu && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-2">
              {['Home', 'Features', 'How It Works', 'About'].map((label) => (
                <a
                  key={label}
                  href={`#${label.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => setMobileMenu(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {label}
                </a>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Link to="/login" className="btn-secondary text-sm" onClick={() => setMobileMenu(false)}>
                  Login
                </Link>
                <Link to="/register" className="btn-primary text-sm" onClick={() => setMobileMenu(false)}>
                  Get Started
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #2563EB 0%, transparent 45%), radial-gradient(circle at 80% 75%, #1D4ED8 0%, transparent 40%)',
          }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3.5 py-1.5 text-xs font-semibold text-brand-100">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-400" />
              Enterprise BEC &amp; Payment Fraud Defense
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.1]">
              Stop Payment Fraud Before It Happens.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              AI-powered business email compromise detection that protects organizations from supplier
              impersonation, fraudulent payment requests, and unauthorized financial changes.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="btn-primary px-6 py-3 text-sm sm:text-base">
                Start Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:text-base"
              >
                Explore Features
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Bank / IFSC / UPI Comparison
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Explainable Risk Breakdown
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Masked Financial Records
              </span>
            </div>
          </div>

          {/* Illustrative Security Engine Preview Visual */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-white/10 bg-navy-850 p-5 shadow-2xl sm:p-6">
              <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full bg-red-500" />
                  <div className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 text-xs font-medium text-slate-400">
                    TrustShift Detection Preview
                  </span>
                </div>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                  Illustrative Scenario
                </span>
              </div>

              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="h-5 w-5 shrink-0 text-red-400" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-red-300">
                        Payment Change Blocked
                      </p>
                      <p className="text-sm font-bold text-white">
                        “We have updated our bank account…”
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white">
                    CRITICAL
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-white/10 bg-navy-800 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Trusted Record
                  </p>
                  <p className="mt-1 font-mono text-xs text-emerald-300">A/C: XXXXXXXX1234</p>
                  <p className="mt-0.5 font-mono text-xs text-emerald-300">IFSC: HDFC***34</p>
                </div>
                <div className="rounded-lg border border-red-500/30 bg-navy-800 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-red-300">
                    Incoming Email
                  </p>
                  <p className="mt-1 font-mono text-xs text-red-300">A/C: XXXXXXXX9012</p>
                  <p className="mt-0.5 font-mono text-xs text-red-300">IFSC: ICIC***88</p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-300">
                <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                    Bank account number mismatch
                  </span>
                  <span className="font-mono text-red-300">Flagged</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                  <span className="inline-flex items-center gap-2">
                    <Eye className="h-3.5 w-3.5 text-orange-400" />
                    Reply-to domain differs from sender
                  </span>
                  <span className="font-mono text-orange-300">Mismatch</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                  <span className="inline-flex items-center gap-2">
                    <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
                    Urgent transfer &amp; bypass language
                  </span>
                  <span className="font-mono text-amber-300">Detected</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Statement */}
      <section className="border-b border-slate-200 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600">
              The Real-World Threat
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
              One Subtle Bank-Change Email Can Divert ₹50,000 — Or Millions
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Imagine your company regularly pays a trusted supplier ₹50,000 every month. One day a
              polished, polite email arrives:
            </p>
            <blockquote className="mt-6 rounded-xl border border-orange-200 bg-white p-5 text-left shadow-card sm:p-6">
              <p className="text-sm font-medium italic leading-relaxed text-slate-800 sm:text-base">
                “Dear Accounts Team, We have updated our bank account. Please send all future
                payments to this new account.”
              </p>
              <footer className="mt-3 text-xs font-semibold uppercase tracking-wide text-orange-700">
                Typical Business Email Compromise (BEC) lure — looks professional, hides modified
                beneficiary details.
              </footer>
            </blockquote>
            <p className="mt-5 text-sm leading-relaxed text-slate-600">
              TrustShift compares incoming messages with previous trusted supplier records, checks
              sender and reply-to authenticity, evaluates email language using NLP and machine
              learning, and alerts your finance team <strong className="text-navy-900">before</strong>{' '}
              any payment is released.
            </p>
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
              Layered Defense Built for Finance &amp; Security Teams
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="card p-6 transition-shadow hover:shadow-elevated"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-navy-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works / Detection Workflow */}
      <section id="how-it-works" className="border-y border-slate-200 bg-navy-900 py-16 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-400">
              Detection Workflow
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              How TrustShift Stops Fraud in Four Steps
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((w) => (
              <div
                key={w.step}
                className="rounded-xl border border-white/10 bg-navy-850 p-6"
              >
                <span className="font-mono text-xs font-bold text-brand-400">STEP {w.step}</span>
                <h3 className="mt-2 text-base font-bold text-white">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits & About */}
      <section id="about" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600">
                Why TrustShift
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
                Transparent, Auditable, Zero Guesswork
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                Unlike opaque black-box tools, TrustShift explains the exact reason every email was
                flagged. It separates deterministic rule-based risk signals from machine learning
                probabilities so analysts can make fast, defensible decisions.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {[
                  'Prevents accidental transfers to fraudulent beneficiary accounts',
                  'Masks stored bank accounts, IFSC codes, and UPI IDs across the UI',
                  'Maintains a full alert investigation timeline and audit log',
                  'Honest ML disclosure: clearly shows model status and dataset metrics',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card bg-slate-50 p-6 sm:p-8">
              <div className="mb-5 flex items-center gap-2 text-navy-900">
                <Layers className="h-5 w-5 text-brand-600" />
                <h3 className="text-base font-bold">Technology Stack</h3>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {TECH_STACK.map((group) => (
                  <div key={group.group} className="rounded-lg border border-slate-200 bg-white p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-brand-600">
                      {group.group}
                    </p>
                    <ul className="mt-2 space-y-1 text-sm text-slate-700">
                      {group.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
            Protect Your Accounts Payable Team Today
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Create an analyst account, register trusted suppliers, and start inspecting suspicious
            payment-change emails in minutes.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/register" className="btn-primary px-6 py-3">
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/login" className="btn-secondary px-6 py-3">
              Sign In to Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 py-10 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <Logo light size="sm" />
          <p className="text-center text-xs text-slate-400">
            TrustShift — AI-Based Business Email Compromise &amp; Payment Fraud Detection System
          </p>
          <div className="flex gap-5 text-xs font-medium">
            <Link to="/login" className="hover:text-white">
              Login
            </Link>
            <Link to="/register" className="hover:text-white">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
