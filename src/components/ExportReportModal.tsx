import React from 'react';
import { X, FileSpreadsheet, FileJson, Printer } from 'lucide-react';
import type { MoodEntry } from '../lib/types';
import { exportMoodReportCsv, exportMoodReportJson } from '../lib/reportExport';

interface ExportReportModalProps {
  open: boolean;
  onClose: () => void;
  entries: MoodEntry[];
  scopeLabel: string;
  onExportLogged?: (format: string) => void;
}

export const ExportReportModal: React.FC<ExportReportModalProps> = ({
  open,
  onClose,
  entries,
  scopeLabel,
  onExportLogged,
}) => {
  if (!open) return null;

  const avgValence = entries.length
    ? Math.round(entries.reduce((sum, e) => sum + e.valence, 0) / entries.length)
    : 0;
  const languagesCount = new Set(entries.map((e) => e.detectedLanguage)).size;

  const handleCsv = () => {
    exportMoodReportCsv(entries, scopeLabel);
    onExportLogged?.('CSV');
    onClose();
  };

  const handleJson = () => {
    exportMoodReportJson(entries, scopeLabel);
    onExportLogged?.('JSON');
    onClose();
  };

  const handlePrint = () => {
    onExportLogged?.('PDF');
    onClose();
    setTimeout(() => window.print(), 180);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-report-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="export-report-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Export Report
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {scopeLabel} · {entries.length} entries · {languagesCount} languages · Avg valence {avgValence >= 0 ? `+${avgValence}` : avgValence}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={handleCsv}
            className="w-full flex items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 hover:bg-emerald-500/5 dark:hover:bg-emerald-500/10 transition-colors text-left disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Spreadsheet Report (CSV)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Full emotion scores, dates, languages, cues, and review notes
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={entries.length === 0}
            onClick={handleJson}
            className="w-full flex items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 hover:bg-indigo-500/5 dark:hover:bg-indigo-500/10 transition-colors text-left disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <FileJson className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Structured Data (JSON)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Portable archive with metadata summary and full arrays
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="w-full flex items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 hover:bg-sky-500/5 dark:hover:bg-sky-500/10 transition-colors text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Print / Save as PDF
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Clean formatted dashboard view via browser print dialog
              </div>
            </div>
          </button>
        </div>

        {entries.length === 0 && (
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-4">
            Run at least one mood analysis to unlock CSV and JSON downloads.
          </p>
        )}
      </div>
    </div>
  );
};
