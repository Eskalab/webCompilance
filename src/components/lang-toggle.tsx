'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/language';
import type { Locale } from '@/lib/i18n';

const OPTIONS: { value: Locale; short: string; label: string }[] = [
  { value: 'es', short: 'ES', label: 'Español' },
  { value: 'en', short: 'EN', label: 'English' },
];

/**
 * Selector de idioma discreto: "ES ⌄" con separador a la izquierda y menú desplegable.
 * Va dentro de la barra superior o del header de cada página (no es flotante).
 */
export default function LangToggle({ className = '' }: { className?: string }) {
  const { locale, setLocale } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = OPTIONS.find((o) => o.value === locale) ?? OPTIONS[0];

  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={locale === 'es' ? 'Cambiar idioma' : 'Change language'}
        className="flex items-center gap-1.5 border-l border-gray-300 pl-3 pr-1 py-1 text-sm font-medium tracking-wide text-[#1f2757] hover:text-[#0f8b8d] transition-colors"
      >
        {current.short}
        <svg
          className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={locale === 'es' ? 'Idioma' : 'Language'}
          className="absolute right-0 top-full z-[60] mt-2 min-w-[120px] rounded-md border border-gray-100 bg-white py-1 shadow-lg"
        >
          {OPTIONS.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === locale}>
              <button
                type="button"
                onClick={() => {
                  setLocale(o.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 px-3 py-1.5 text-sm transition-colors hover:bg-gray-50 ${
                  o.value === locale ? 'font-semibold text-[#0f8b8d]' : 'text-[#1f2757]'
                }`}
              >
                {o.label}
                <span className="text-xs text-gray-400">{o.short}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
