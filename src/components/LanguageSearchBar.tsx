import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, Globe, X, Check } from 'lucide-react';
import { filterLanguages } from '../lib/languages';

interface LanguageSearchBarProps {
  value: string;
  onChange: (language: string) => void;
  placeholder?: string;
  label?: string;
  compact?: boolean;
}

export const LanguageSearchBar: React.FC<LanguageSearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search 40+ languages (e.g., Spanish, Hindi, Japanese, Kannada)...',
  label,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => filterLanguages(query), [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (langName: string) => {
    onChange(langName);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      {label && (
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
          {label}
        </label>
      )}
      <div
        className={`flex items-center gap-2.5 bg-white dark:bg-slate-900 border transition-colors rounded-xl ${
          open
            ? 'border-indigo-500 ring-2 ring-indigo-500/20'
            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        } ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'}`}
      >
        <Search className="w-4 h-4 text-slate-400 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={open ? query : query || ''}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder={value && !open ? `Language: ${value} — type to search` : placeholder}
          aria-label={label || 'Search language'}
          className="w-full min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear language search"
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 whitespace-nowrap shrink-0 pl-2 border-l border-slate-200 dark:border-slate-700">
          <Globe className="w-3.5 h-3.5" />
          {value}
        </span>
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-40 mt-2 w-full max-h-72 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1.5"
        >
          {matches.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching languages for &ldquo;{query}&rdquo;
            </div>
          ) : (
            matches.map((lang) => {
              const selected = value === lang.name;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => handleSelect(lang.name)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition-colors ${
                    selected
                      ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex items-baseline gap-2">
                    <span className="font-medium truncate">{lang.name}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {lang.nativeName} · {lang.region}
                    </span>
                  </div>
                  {selected && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
