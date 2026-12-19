import { X } from 'lucide-react';
import React from 'react';

interface ModalFrameProps {
  title: string;
  subtitle?: string;
  cash: number;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function ModalFrame({
  title,
  subtitle,
  cash,
  onClose,
  children,
  maxWidthClass = 'max-w-5xl',
}: ModalFrameProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-xl bg-[#0f1623] border border-slate-700/80 shadow-2xl overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800 shrink-0">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-wide uppercase">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-amber-500/40 flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase text-slate-400">Cash</span>
              <span className="font-mono-num text-sm sm:text-base font-bold text-amber-400">
                ${cash.toLocaleString()}
              </span>
            </div>
            <button
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
