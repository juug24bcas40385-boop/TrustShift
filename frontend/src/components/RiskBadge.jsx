import React from 'react';

const RISK_STYLES = {
  CRITICAL: 'bg-red-100 text-red-800 border-red-200',
  HIGH: 'bg-orange-100 text-orange-800 border-orange-200',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const RISK_DOTS = {
  CRITICAL: 'bg-red-600',
  HIGH: 'bg-orange-600',
  MEDIUM: 'bg-amber-500',
  LOW: 'bg-emerald-600',
};

const STATUS_STYLES = {
  open: 'bg-red-50 text-red-700 border-red-200',
  flagged: 'bg-orange-50 text-orange-700 border-orange-200',
  investigating: 'bg-blue-50 text-blue-700 border-blue-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  reviewed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  safe: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function RiskBadge({ level }) {
  const key = (level || 'LOW').toUpperCase();
  const cls = RISK_STYLES[key] || RISK_STYLES.LOW;
  const dot = RISK_DOTS[key] || RISK_DOTS.LOW;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide whitespace-nowrap ${cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {key}
    </span>
  );
}

export function StatusBadge({ status }) {
  const key = (status || 'safe').toLowerCase();
  const cls = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize whitespace-nowrap ${cls}`}
    >
      {key.replace(/_/g, ' ')}
    </span>
  );
}
