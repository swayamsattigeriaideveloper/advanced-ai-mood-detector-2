import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { Download, RefreshCw, ShieldCheck, Check, X } from 'lucide-react';
import {
  MOOD_CATEGORY_META,
  ROLE_LABELS,
  type AuditLog,
  type MoodEntry,
  type UserProfile,
  type UserRole,
} from '../lib/types';

interface AdminDashboardProps {
  profile: UserProfile;
  users: UserProfile[];
  entries: MoodEntry[];
  auditLogs: AuditLog[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onUpdateUserRole: (target: UserProfile, newRole: UserRole) => Promise<void>;
  onExportReport: (entries: MoodEntry[]) => void;
}

const PERMISSION_MATRIX: Array<{
  capability: string;
  customer: boolean;
  staff: boolean;
  admin: boolean;
}> = [
  { capability: 'Run Text, Facial & Voice Mood Analysis', customer: true, staff: true, admin: true },
  { capability: 'Search 40+ Languages & Export Personal Report', customer: true, staff: true, admin: true },
  { capability: 'View Personal Analytics Trends Over Time', customer: true, staff: true, admin: true },
  { capability: 'Review Shared Customer Mood Queue & Add Staff Notes', customer: false, staff: true, admin: true },
  { capability: 'View Aggregated Cohort Trends', customer: false, staff: true, admin: true },
  { capability: 'Manage User Roles (Customer / Staff / Admin)', customer: false, staff: false, admin: true },
  { capability: 'Access Full Organization Analytics & Audit Log', customer: false, staff: false, admin: true },
  { capability: 'Reopen Resolved Staff Reviews & Delete Any Entry', customer: false, staff: false, admin: true },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  profile,
  users,
  entries,
  auditLogs,
  loading,
  onRefresh,
  onUpdateUserRole,
  onExportReport,
}) => {
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const customers = users.filter((u) => u.role === 'customer').length;
    const staff = users.filter((u) => u.role === 'staff').length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const avgValence = entries.length
      ? Math.round(entries.reduce((s, e) => s + e.valence, 0) / entries.length)
      : 0;
    const followUps = entries.filter((e) => e.needsFollowUp && e.reviewStatus !== 'resolved').length;
    return { totalUsers: users.length, customers, staff, admins, avgValence, followUps };
  }, [users, entries]);

  const categoryChartData = useMemo(() => {
    return (['positive', 'neutral', 'challenging', 'stressed'] as const).map((key) => ({
      name: MOOD_CATEGORY_META[key].label,
      count: entries.filter((e) => e.moodCategory === key).length,
      color: MOOD_CATEGORY_META[key].color,
    }));
  }, [entries]);

  const handleRoleChange = async (target: UserProfile, newRole: UserRole) => {
    if (target.role === newRole) return;
    setUpdatingUid(target.uid);
    setError(null);
    setFeedback(null);
    try {
      await onUpdateUserRole(target, newRole);
      setFeedback(`Updated ${target.displayName} to ${ROLE_LABELS[newRole]}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin &amp; Owner Control Panel
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage Customer, Staff, and Admin permissions, monitor organization mood trends, and inspect immutable audit logs.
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
            onClick={() => onExportReport(entries)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>
      </div>

      {/* Org KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Accounts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
            {stats.totalUsers}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
            {stats.admins} Admin · {stats.staff} Staff · {stats.customers} Customer
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Org Mood Entries</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1.5">
            {entries.length}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">All modalities</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Follow-Ups</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1.5">
            {stats.followUps}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Unresolved flagged</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Org Valence</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1.5">
            {stats.avgValence >= 0 ? `+${stats.avgValence}` : stats.avgValence}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Scale −100 to +100</div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-sm">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* Team & Role Management Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              User Accounts &amp; Role Assignment
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Changes enforce instantly via Firestore security rules and log to the audit trail
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-indigo-500 shrink-0" />
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading accounts...</div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No user accounts found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6 font-medium">Member</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Language</th>
                  <th className="py-3 px-6 font-medium text-right">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {users.map((u) => {
                  const isSelf = u.uid === profile.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-6 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {u.displayName}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-indigo-500">You</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {u.preferredLanguage}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <select
                          value={u.role}
                          disabled={updatingUid === u.uid || isSelf}
                          onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                          aria-label={`Role for ${u.displayName}`}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-60 focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="customer">Customer</option>
                          <option value="staff">Staff</option>
                          <option value="admin">Admin / Owner</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Category Distribution + Audit Logs Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Mood Category Distribution
          </h2>
          {entries.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No organization mood data recorded yet.
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {categoryChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Immutable Security &amp; RBAC Audit Log
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No role updates, staff reviews, or report exports logged yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <div className="text-slate-900 dark:text-slate-100 font-medium">
                      {log.detail}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {log.actorName} · {log.action.replace('_', ' ')}
                    </div>
                  </div>
                  <div className="text-slate-400 dark:text-slate-500 whitespace-nowrap tabular-nums shrink-0">
                    {log.createdAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RBAC Permission Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Role-Based Access Control Matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mirrored between the interface and server-verified Firestore security rules
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6 text-left font-medium">Capability</th>
                <th className="py-3 px-4 text-center font-medium">Customer</th>
                <th className="py-3 px-4 text-center font-medium">Staff</th>
                <th className="py-3 px-6 text-center font-medium">Admin / Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {PERMISSION_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="py-3 px-6 text-slate-800 dark:text-slate-200">{row.capability}</td>
                  <td className="py-3 px-4 text-center">
                    {row.customer ? (
                      <Check className="w-4 h-4 text-emerald-500 mx-auto" />
                    ) : (
                      <X className="w-4 h-4 text-slate-300 dark:text-slate-700 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {row.staff ? (
                      <Check className="w-4 h-4 text-emerald-500 mx-auto" />
                    ) : (
                      <X className="w-4 h-4 text-slate-300 dark:text-slate-700 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-6 text-center">
                    {row.admin ? (
                      <Check className="w-4 h-4 text-emerald-500 mx-auto" />
                    ) : (
                      <X className="w-4 h-4 text-slate-300 dark:text-slate-700 mx-auto" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
