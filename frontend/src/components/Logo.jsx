import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function Logo({ light = false, size = 'md' }) {
  const iconBox = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-lg';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const textSize = size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} flex items-center justify-center bg-brand-600 text-white shadow-sm ring-1 ring-white/15`}
      >
        <ShieldCheck className={iconSize} strokeWidth={2.25} />
      </div>
      <div className="leading-none">
        <span
          className={`${textSize} font-extrabold tracking-tight ${
            light ? 'text-white' : 'text-navy-900'
          }`}
        >
          Trust<span className="text-brand-500">Shift</span>
        </span>
      </div>
    </div>
  );
}
