import React, { useMemo, useState } from 'react';
import {
  Download,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  MOOD_CATEGORY_META,
  type MoodEntry,
  type ReviewStatus,
  type UserProfile,
} from '../lib/types';

interface StaffDashboardProps {
  profile: UserProfile;
  entries: MoodEntry[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onReviewEntry: (
    entry: MoodEntry,
    status: ReviewStatus,
    note: string,
    needsFollowUp: boolean
  ) => Promise<void>;
  onExportReport: (filtered: MoodEntry[]) => void;
}

type QueueFilter = 'all' | 'followup' | 'pending' | 'reviewed' | 'resolved';

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  profile,
  entries,
  loading,
  onRefresh,
  onReviewEntry,
  onExportReport,
}) => {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [queryText, setQueryText] = useState('');
  const [activeEntry, setActiveEntry] = useState<MoodEntry | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<ReviewStatus>('reviewed');
  const [followUpDraft, setFollowUpDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === 'followup' && !e.needsFollowUp) return false;
      if (filter === 'pending' && e.reviewStatus !== 'pending') return false;
      if (filter === 'reviewed' && e.reviewStatus !== 'reviewed') return false;
      if (filter === 'resolved' && e.reviewStatus !== 'resolved') return false;
      if (
        q &&
        !e.authorName.toLowerCase().includes(q) &&
        !e.primaryMood.toLowerCase().includes(q) &&
        !e.detectedLanguage.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [entries, filter, queryText]);

  const counts = useMemo(() => {
    return {
      total: entries.length,
      followup: entries.filter((e) => e.needsFollowUp).length,
      pending: entries.filter((e) => e.reviewStatus === 'pending').length,
      resolved: entries.filter((e) => e.reviewStatus === 'resolved').length,
      avgValence: entries.length
        ? Math.round(entries.reduce((s, e) => s + e.valence, 0) / entries.length)
        : 0,
    };
  }, [entries]);

  const openReview = (entry: MoodEntry) => {
    setActiveEntry(entry);
    setNoteDraft(entry.staffNote || '');
    setStatusDraft(entry.reviewStatus === 'none' ? 'reviewed' : entry.reviewStatus);
    setFollowUpDraft(entry.needsFollowUp);
    setError(null);
  };

  const handleSaveReview = async () => {
    if (!activeEntry) return;
    setSaving(true);
    setError(null);
    try {
      await onReviewEntry(activeEntry, statusDraft, noteDraft, followUpDraft);
      setActiveEntry(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Staff Support Desk
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Review customer mood check-ins shared with Staff ({profile.displayName}). Private unshared customer entries stay hidden.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onExportReport(filtered)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>
      </div>

      {/* Staff KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Shared Entries</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
            {counts.total}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Consented for review</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Needs Follow-Up</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1.5">
            {counts.followup}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Flagged by AI or user</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Queue</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1.5">
            {counts.pending}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Awaiting staff note</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Cohort Avg Valence</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1.5">
            {counts.avgValence >= 0 ? `+${counts.avgValence}` : counts.avgValence}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{counts.resolved} resolved</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="flex-1 flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by customer name, mood, or language..."
            className="w-full min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {(
            [
              ['all', 'All Shared'],
              ['followup', 'Follow-Up'],
              ['pending', 'Pending'],
              ['reviewed', 'Reviewed'],
              ['resolved', 'Resolved'],
            ] as Array<[QueueFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                filter === key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Queue Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading shared customer queue...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              No shared entries in this queue
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              When customers opt in to share a mood analysis with Staff, it appears here for follow-up.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Mood</th>
                  <th className="py-3 px-4 font-medium">Language</th>
                  <th className="py-3 px-4 font-medium">Input</th>
                  <th className="py-3 px-4 font-medium text-right">Valence</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-6 font-medium text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((entry) => {
                  const meta = MOOD_CATEGORY_META[entry.moodCategory];
                  const isResolved = entry.reviewStatus === 'resolved';
                  const isLockedForStaff = isResolved && profile.role !== 'admin';

                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-6 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {entry.authorName}
                        <div className="text-xs text-slate-400 font-normal tabular-nums">
                          {entry.createdAt.toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {entry.primaryMood}
                        </span>
                        {entry.needsFollowUp && (
                          <span className="ml-2 inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                            <AlertTriangle className="w-3 h-3" />
                            Follow-up
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {entry.detectedLanguage}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 capitalize whitespace-nowrap">
                        {entry.modality}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${meta.textClass}`}
                      >
                        {entry.valence >= 0 ? `+${entry.valence}` : entry.valence}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-slate-700 dark:text-slate-300">
                          {entry.reviewStatus === 'resolved' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          ) : entry.reviewStatus === 'pending' ? (
                            <Clock className="w-3.5 h-3.5 text-amber-500" />
                          ) : (
                            <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
                          )}
                          {entry.reviewStatus}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isLockedForStaff}
                          onClick={() => openReview(entry)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer"
                        >
                          {isLockedForStaff ? 'Locked' : entry.staffNote ? 'Update Note' : 'Review'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {activeEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Staff Review · {activeEntry.authorName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {activeEntry.primaryMood} · {activeEntry.detectedLanguage} · Valence{' '}
                  {activeEntry.valence >= 0 ? `+${activeEntry.valence}` : activeEntry.valence}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveEntry(null)}
                aria-label="Close review dialog"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
              <p>{activeEntry.summary}</p>
              {activeEntry.excerpt && (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                  &ldquo;{activeEntry.excerpt}&rdquo;
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Review Status
                </label>
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as ReviewStatus)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="pending">Pending Follow-Up</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved (Locks entry for Staff)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Internal Staff Note
                </label>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  maxLength={600}
                  rows={3}
                  placeholder="Document outreach, context, or recommended support action..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={followUpDraft}
                  onChange={(e) => setFollowUpDraft(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600"
                />
                Keep flagged for follow-up
              </label>
            </div>

            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActiveEntry(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveReview}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Review'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
