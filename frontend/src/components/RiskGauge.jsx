import React from 'react';

const LEVEL_COLORS = {
  CRITICAL: { stroke: '#DC2626', text: 'text-red-600', bg: 'bg-red-50' },
  HIGH: { stroke: '#EA580C', text: 'text-orange-600', bg: 'bg-orange-50' },
  MEDIUM: { stroke: '#D97706', text: 'text-amber-600', bg: 'bg-amber-50' },
  LOW: { stroke: '#059669', text: 'text-emerald-600', bg: 'bg-emerald-50' },
};

export default function RiskGauge({ score = 0, level = 'LOW' }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const palette = LEVEL_COLORS[(level || 'LOW').toUpperCase()] || LEVEL_COLORS.LOW;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg className="h-36 w-36 -rotate-90" viewBox="0 0 132 132" aria-label={`Risk score ${clamped} out of 100`}>
        <circle
          cx="66"
          cy="66"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="12"
        />
        <circle
          cx="66"
          cy="66"
          r={radius}
          fill="none"
          stroke={palette.stroke}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-3xl font-extrabold tracking-tight ${palette.text}`}>{clamped}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          / 100
        </span>
      </div>
    </div>
  );
}
