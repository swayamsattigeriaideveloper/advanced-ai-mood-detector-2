import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { Download, Search, Sparkles, X, Trash2 } from 'lucide-react';
import {
  EMOTION_KEYS,
  MOOD_CATEGORY_META,
  type MoodEntry,
  type MoodModality,
} from '../lib/types';
import { MoodResultCard } from './MoodResultCard';

interface AnalyticsDashboardProps {
  title: string;
  subtitle: string;
  entries: MoodEntry[];
  loading: boolean;
  onStartAnalysis: () => void;
  onExportReport: (filtered: MoodEntry[]) => void;
  onToggleShare?: (entry: MoodEntry) => Promise<void>;
  onDeleteEntry?: (entryId: string) => Promise<void>;
}

type RangeKey = '7d' | '30d' | 'all';

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  title,
  subtitle,
  entries,
  loading,
  onStartAnalysis,
  onExportReport,
  onToggleShare,
  onDeleteEntry,
}) => {
  const [range, setRange] = useState<RangeKey>('30d');
  const [modalityFilter, setModalityFilter] = useState<'all' | MoodModality>('all');
  const [languageQuery, setLanguageQuery] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<MoodEntry | null>(null);

  const filtered = useMemo(() => {
    const now = Date.now();
    const cutoff =
      range === '7d'
        ? now - 7 * 86400_000
        : range === '30d'
        ? now - 30 * 86400_000
        : 0;
    const q = languageQuery.trim().toLowerCase();

    return entries.filter((e) => {
      if (e.createdAt.getTime() < cutoff) return false;
      if (modalityFilter !== 'all' && e.modality !== modalityFilter) return false;
      if (
        q &&
        !e.detectedLanguage.toLowerCase().includes(q) &&
        !e.language.toLowerCase().includes(q) &&
        !e.primaryMood.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [entries, range, modalityFilter, languageQuery]);

  const kpis = useMemo(() => {
    if (filtered.length === 0) {
      return { total: 0, avgValence: 0, avgArousal: 0, topMood: '—', languages: 0 };
    }
    const avgValence = Math.round(
      filtered.reduce((s, e) => s + e.valence, 0) / filtered.length
    );
    const avgArousal = Math.round(
      filtered.reduce((s, e) => s + e.arousal, 0) / filtered.length
    );
    const counts = new Map<string, number>();
    filtered.forEach((e) => counts.set(e.primaryMood, (counts.get(e.primaryMood) || 0) + 1));
    const topMood = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    const languages = new Set(filtered.map((e) => e.detectedLanguage)).size;
    return { total: filtered.length, avgValence, avgArousal, topMood, languages };
  }, [filtered]);

  const trendSeries = useMemo(() => {
    return [...filtered]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((e) => ({
        date: e.createdAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        valence: e.valence,
        arousal: e.arousal,
        mood: e.primaryMood,
      }));
  }, [filtered]);

  const emotionAverages = useMemo(() => {
    if (filtered.length === 0) return [];
    return EMOTION_KEYS.map(({ key, label, color }) => ({
      label,
      color,
      score: Math.round(
        filtered.reduce((sum, e) => sum + (e.emotionScores[key] ?? 0), 0) / filtered.length
      ),
    }));
  }, [filtered]);

  const languageBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((e) => {
      map.set(e.detectedLanguage, (map.get(e.detectedLanguage) || 0) + 1);
    });
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([language, count]) => ({ language, count }));
  }, [filtered]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={() => onExportReport(filtered)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            Export Report
          </button>
          <button
            type="button"
            onClick={onStartAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Start Analysis
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 no-print">
        <div className="flex-1 flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={languageQuery}
            onChange={(e) => setLanguageQuery(e.target.value)}
            placeholder="Filter analytics by language or mood..."
            aria-label="Filter analytics by language or mood"
            className="w-full min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {languageQuery && (
            <button
              type="button"
              onClick={() => setLanguageQuery('')}
              aria-label="Clear filter"
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(['7d', '30d', 'all'] as RangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  range === key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {key === '7d' ? '7 Days' : key === '30d' ? '30 Days' : 'All Time'}
              </button>
            ))}
          </div>

          <select
            value={modalityFilter}
            onChange={(e) => setModalityFilter(e.target.value as 'all' | MoodModality)}
            aria-label="Filter by input modality"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Inputs</option>
            <option value="text">Text Only</option>
            <option value="facial">Facial Only</option>
            <option value="voice">Voice Only</option>
            <option value="multimodal">Multimodal</option>
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Analyses</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
            {kpis.total}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
            {kpis.languages} languages detected
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Dominant Mood</div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1.5 truncate">
            {kpis.topMood}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
            Most frequent state
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Valence</div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${
              kpis.avgValence >= 15
                ? 'text-emerald-600 dark:text-emerald-400'
                : kpis.avgValence <= -15
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-sky-600 dark:text-sky-400'
            }`}
          >
            {kpis.avgValence >= 0 ? `+${kpis.avgValence}` : kpis.avgValence}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
            Scale −100 to +100
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Energy</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1.5">
            {kpis.avgArousal}%
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
            Emotional arousal
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading mood analytics...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            No mood entries match this view
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Run a text, facial, or voice analysis to populate your trend charts and language insights over time.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onStartAnalysis}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Start Analysis
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Mood Valence Trend Over Time
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tracks positivity (−100 to +100) and activation energy (0–100)
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendSeries} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="valenceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[-100, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <ReferenceLine y={0} stroke="#64748B" strokeDasharray="4 4" strokeOpacity={0.5} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="valence"
                      name="Valence"
                      stroke="#6366F1"
                      strokeWidth={2.5}
                      fill="url(#valenceGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Average Emotion Profile
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mean intensity across the 8 tracked dimensions
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={emotionAverages}
                    layout="vertical"
                    margin={{ top: 4, right: 14, left: 10, bottom: 0 }}
                  >
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="label" width={68} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="score" name="Average %" radius={[0, 6, 6, 0]}>
                      {emotionAverages.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Language Distribution Strip */}
          {languageBreakdown.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Languages Tracked
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {languageBreakdown.map((item) => (
                  <div
                    key={item.language}
                    className="border border-slate-200/80 dark:border-slate-800 rounded-xl px-4 py-3"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.language}
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {item.count}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* History Data Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Analysis History
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filtered.length} records
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-6 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Mood</th>
                    <th className="py-3 px-4 font-medium">Input</th>
                    <th className="py-3 px-4 font-medium">Language</th>
                    <th className="py-3 px-4 font-medium text-right">Valence</th>
                    <th className="py-3 px-4 font-medium text-right">Confidence</th>
                    <th className="py-3 px-6 font-medium text-right no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filtered.map((entry) => {
                    const meta = MOOD_CATEGORY_META[entry.moodCategory];
                    return (
                      <tr
                        key={entry.id}
                        onClick={() => setSelectedEntry(entry)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-6 text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {entry.createdAt.toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {entry.primaryMood}
                          <span className={`ml-2 text-xs font-normal ${meta.textClass}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 capitalize whitespace-nowrap">
                          {entry.modality}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {entry.detectedLanguage}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${meta.textClass}`}
                        >
                          {entry.valence >= 0 ? `+${entry.valence}` : entry.valence}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {entry.confidence}%
                        </td>
                        <td
                          className="py-3 px-6 text-right no-print"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {onDeleteEntry && !entry.localOnly && (
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(entry.id)}
                              aria-label="Delete mood entry"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Entry Detail Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-slate-50 dark:bg-slate-950 rounded-2xl p-4 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {selectedEntry.createdAt.toLocaleString()} · {selectedEntry.authorName}
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label="Close detail view"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <MoodResultCard
              result={selectedEntry}
              saved={!selectedEntry.localOnly}
              isSignedIn
              shareWithStaff={selectedEntry.shareWithStaff}
              onToggleShare={
                onToggleShare && !selectedEntry.localOnly
                  ? async () => {
                      await onToggleShare(selectedEntry);
                      setSelectedEntry({
                        ...selectedEntry,
                        shareWithStaff: !selectedEntry.shareWithStaff,
                      });
                    }
                  : undefined
              }
              onDelete={
                onDeleteEntry && !selectedEntry.localOnly
                  ? async () => {
                      await onDeleteEntry(selectedEntry.id);
                      setSelectedEntry(null);
                    }
                  : undefined
              }
            />
          </div>
        </div>
      )}
    </div>
  );
};
