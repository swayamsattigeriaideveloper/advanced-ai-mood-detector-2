import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Gift, Heart, Plus, Target, Trash2 } from 'lucide-react';
import { AnimatedFireCounter } from './AnimatedFireCounter';
import { RewardArtwork } from './RewardArtwork';
import {
  GOAL_PRESETS,
  REWARD_THEME_LABELS,
  type GoalPreset,
  type PositivityReward,
  type RewardTheme,
  type StreakGoal,
} from '../lib/streakService';
import type { MoodEntry } from '../lib/types';

interface StreakDashboardProps {
  entries: MoodEntry[];
  goals: StreakGoal[];
  rewards: PositivityReward[];
  activeGoal: StreakGoal | null;
  burstKey: number;
  claimingGoalId: string | null;
  onStartAnalysis: () => void;
  onSelectPreset: (preset: GoalPreset) => Promise<void>;
  onCreateCustomGoal: (payload: {
    title: string;
    description: string;
    targetStreak: number;
    rewardTheme: RewardTheme;
  }) => Promise<void>;
  onSetPrimaryGoal: (goalId: string) => Promise<void>;
  onDeleteGoal: (goalId: string) => Promise<void>;
  onClaimGoal: (goal: StreakGoal) => Promise<void>;
  onToggleFavoriteReward: (rewardId: string, nextValue: boolean) => Promise<void>;
}

export function StreakDashboard({
  entries,
  goals,
  rewards,
  activeGoal,
  burstKey,
  claimingGoalId,
  onStartAnalysis,
  onSelectPreset,
  onCreateCustomGoal,
  onSetPrimaryGoal,
  onDeleteGoal,
  onClaimGoal,
  onToggleFavoriteReward,
}: StreakDashboardProps) {
  const streakCount = entries.length;

  const [section, setSection] = useState<'overview' | 'goals' | 'vault'>('overview');
  const [title, setTitle] = useState('');
  const [targetStreak, setTargetStreak] = useState(String(Math.max(3, streakCount + 3)));
  const [description, setDescription] = useState('');
  const [rewardTheme, setRewardTheme] = useState<RewardTheme>('affirmation');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [vaultFilter, setVaultFilter] = useState<'all' | 'favorites'>('all');

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');
  const visibleRewards = vaultFilter === 'favorites' ? rewards.filter((r) => r.isFavorite) : rewards;

  const avgValence = useMemo(() => {
    if (entries.length === 0) return null;
    return Math.round(entries.reduce((sum, e) => sum + e.valence, 0) / entries.length);
  }, [entries]);

  const modalityCounts = useMemo(() => {
    const counts = { text: 0, face: 0, voice: 0, multimodal: 0 };
    for (const e of entries) {
      if (e.modality in counts) {
        counts[e.modality as keyof typeof counts] += 1;
      }
    }
    return counts;
  }, [entries]);

  const chartData = useMemo(() => {
    const days: Array<{ key: string; label: string; analyses: number }> = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 9; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      days.push({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        analyses: 0,
      });
    }
    const indexMap = new Map(days.map((d, idx) => [d.key, idx]));
    for (const e of entries) {
      const key = e.createdAt instanceof Date ? e.createdAt.toISOString().slice(0, 10) : '';
      const idx = indexMap.get(key);
      if (idx !== undefined) days[idx].analyses += 1;
    }
    return days.map(({ label, analyses }) => ({ date: label, analyses }));
  }, [entries]);

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedTitle = title.trim();
    const numericTarget = Math.round(Number(targetStreak));
    if (!cleanedTitle) {
      setFormError('Please enter a name for your streak goal.');
      return;
    }
    if (!Number.isFinite(numericTarget) || numericTarget < 1 || numericTarget > 1000) {
      setFormError('Choose a target streak between 1 and 1,000 analyses.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateCustomGoal({
        title: cleanedTitle,
        description:
          description.trim() ||
          `Reach ${numericTarget} mood analyses to earn a ${REWARD_THEME_LABELS[rewardTheme].label.toLowerCase()}.`,
        targetStreak: numericTarget,
        rewardTheme,
      });
      setTitle('');
      setDescription('');
      setTargetStreak(String(Math.max(numericTarget + 3, streakCount + 3)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & sub-navigation */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Fire Streak &amp; Positivity Rewards
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Every text, facial, or voice mood analysis counts as +1 streak. Complete your chosen goals to unlock positivity keepsakes.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl self-start sm:self-auto shrink-0 border border-slate-200 dark:border-slate-800">
          {([
            { id: 'overview', label: 'Dashboard' },
            { id: 'goals', label: `Goals (${activeGoals.length})` },
            { id: 'vault', label: `Rewards (${rewards.length})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                section === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Hero Animated Fire Counter (always prominent on overview & goals) */}
      {section !== 'vault' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7">
            <AnimatedFireCounter
              streakCount={streakCount}
              burstKey={burstKey}
              activeGoalTitle={activeGoal?.title}
              activeGoalTarget={activeGoal?.targetStreak ?? null}
              onAnalyzeClick={onStartAnalysis}
            />
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
                <span>Primary Streak Goal</span>
                <button
                  type="button"
                  onClick={() => setSection('goals')}
                  className="text-orange-600 dark:text-orange-400 font-medium hover:underline cursor-pointer"
                >
                  {activeGoal ? 'Manage Goals' : 'Choose Goal'}
                </button>
              </div>

              {activeGoal ? (
                <div>
                  <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                    {activeGoal.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {activeGoal.description}
                  </p>
                  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-500 dark:text-slate-400">Progress</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {streakCount} / {activeGoal.targetStreak}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-orange-600 rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((streakCount / activeGoal.targetStreak) * 100))}%`,
                        }}
                      />
                    </div>
                    {streakCount >= activeGoal.targetStreak ? (
                      <button
                        type="button"
                        onClick={() => void onClaimGoal(activeGoal)}
                        disabled={claimingGoalId === activeGoal.id}
                        className="mt-2 w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-medium bg-orange-600 hover:bg-orange-500 text-white rounded-xl cursor-pointer disabled:opacity-60"
                      >
                        <Gift className="w-4 h-4" />
                        {claimingGoalId === activeGoal.id ? 'Unlocking Reward...' : 'Claim Positivity Reward'}
                      </button>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Reward theme: <span className="font-medium text-slate-900 dark:text-slate-200">{REWARD_THEME_LABELS[activeGoal.rewardTheme].label}</span>
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-4">
                  <Target className="w-7 h-7 text-orange-600 mb-3" />
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                    Pick your first milestone
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Choose a goal target like 3, 5, or 10 analyses. When you reach it, you earn a personalized positivity keepsake.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('goals')}
                    className="mt-4 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl cursor-pointer"
                  >
                    Browse Streak Goals
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">{modalityCounts.text}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Text</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">{modalityCounts.face}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Face</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">{modalityCounts.voice}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Voice</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OVERVIEW SECTION */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Fire Streak</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{streakCount}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">1 analysis = +1</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Average Valence</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {avgValence === null ? '—' : avgValence > 0 ? `+${avgValence}` : avgValence}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Scale -100 to +100</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Completed Goals</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{completedGoals.length}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{activeGoals.length} active</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Positivity Rewards</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{rewards.length}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Saved in vault</p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              10-Day Streak Activity
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
              Daily mood analyses contributing to your fire streak
            </p>
            {entries.length === 0 ? (
              <div className="h-[210px] flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-center px-6">
                <p className="text-sm font-medium text-slate-900 dark:text-white">No check-ins logged yet</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Run your first text, face, or voice mood analysis to ignite your streak chart.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="streakFireGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EA580C" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#EA580C" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#161412',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="analyses" name="Analyses" stroke="#EA580C" strokeWidth={2.5} fill="url(#streakFireGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* GOALS SECTION */}
      {section === 'goals' && (
        <div className="space-y-6">
          {activeGoals.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeGoals.map((goal) => {
                const isReady = streakCount >= goal.targetStreak;
                const pct = Math.min(100, Math.round((streakCount / goal.targetStreak) * 100));
                return (
                  <div
                    key={goal.id}
                    className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border ${
                      goal.isPrimary ? 'border-orange-500' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {REWARD_THEME_LABELS[goal.rewardTheme].label}
                          {goal.isPrimary && <span className="text-orange-600 dark:text-orange-400 font-medium"> · Primary</span>}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white truncate mt-0.5">{goal.title}</h3>
                      </div>
                      <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white shrink-0">
                        {streakCount}/{goal.targetStreak}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{goal.description}</p>
                    <div className="mt-4 w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-orange-600 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      {isReady ? (
                        <button
                          type="button"
                          onClick={() => void onClaimGoal(goal)}
                          disabled={claimingGoalId === goal.id}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-orange-600 hover:bg-orange-500 text-white rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          {claimingGoalId === goal.id ? 'Unlocking...' : 'Claim Reward'}
                        </button>
                      ) : !goal.isPrimary ? (
                        <button
                          type="button"
                          onClick={() => void onSetPrimaryGoal(goal.id)}
                          className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg cursor-pointer"
                        >
                          Set as Primary
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-orange-600 dark:text-orange-400">
                          {goal.targetStreak - streakCount} left to unlock
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeleteGoal(goal.id)}
                        aria-label={`Delete goal ${goal.title}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-3">
              Choose a Preset Goal
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {GOAL_PRESETS.map((preset) => {
                const match = goals.find((g) => g.title === preset.title && g.targetStreak === preset.targetStreak);
                const done = match?.status === 'completed';
                return (
                  <div
                    key={preset.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col"
                  >
                    <div className="relative h-28">
                      <RewardArtwork imageKey={preset.imageKey} className="w-full h-full" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      <span className="absolute bottom-2.5 left-4 font-mono text-xs font-semibold text-white tabular-nums">
                        Target: {preset.targetStreak} analyses
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{REWARD_THEME_LABELS[preset.rewardTheme].label}</p>
                        <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">{preset.title}</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{preset.description}</p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        {done ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            Completed
                          </span>
                        ) : match ? (
                          <span className="text-xs font-medium text-orange-600 dark:text-orange-400">In your active goals</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void onSelectPreset(preset)}
                            className="w-full py-2 text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg cursor-pointer"
                          >
                            Choose This Goal
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-1">
              Create a Custom Streak Goal
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Choose your own analysis target and the style of positivity reward you want to unlock.
            </p>
            {formError && (
              <p className="mb-3 text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}
            <form onSubmit={handleCustomSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <label htmlFor="custom-goal-title" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Goal title</label>
                <input
                  id="custom-goal-title"
                  type="text"
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Mindful Week Challenge"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="custom-goal-target" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Target analyses</label>
                <input
                  id="custom-goal-target"
                  type="number"
                  min={1}
                  max={1000}
                  value={targetStreak}
                  onChange={(e) => setTargetStreak(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-4">
                <label htmlFor="custom-goal-theme" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Positivity reward</label>
                <select
                  id="custom-goal-theme"
                  value={rewardTheme}
                  onChange={(e) => setRewardTheme(e.target.value as RewardTheme)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {Object.entries(REWARD_THEME_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-9">
                <input
                  type="text"
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional motivation note..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-orange-600 hover:bg-orange-500 text-white rounded-xl cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'Save Goal'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* REWARDS VAULT SECTION */}
      {section === 'vault' && (
        <div className="space-y-5">
          {rewards.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl w-fit border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setVaultFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  vaultFilter === 'all' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All Keepsakes ({rewards.length})
              </button>
              <button
                type="button"
                onClick={() => setVaultFilter('favorites')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  vaultFilter === 'favorites' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Favorites
              </button>
            </div>
          )}

          {rewards.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
              <Gift className="w-8 h-8 text-orange-600 mx-auto mb-3" />
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                No positivity rewards unlocked yet
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
                Pick a streak goal and keep running mood analyses. Each completed goal unlocks a personal affirmation, quote, ritual, and gratitude prompt here.
              </p>
              <button
                type="button"
                onClick={() => setSection('goals')}
                className="mt-5 px-5 py-2.5 text-sm font-medium bg-orange-600 hover:bg-orange-500 text-white rounded-xl cursor-pointer"
              >
                Choose a Streak Goal
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {visibleRewards.map((reward) => (
                <article
                  key={reward.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="relative h-44">
                    <RewardArtwork imageKey={reward.imageKey} className="w-full h-full" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <button
                      type="button"
                      onClick={() => void onToggleFavoriteReward(reward.id, !reward.isFavorite)}
                      aria-label={reward.isFavorite ? 'Remove from favorites' : 'Save to favorites'}
                      className="absolute top-3.5 right-3.5 p-2 rounded-full bg-black/45 hover:bg-black/65 text-white cursor-pointer"
                    >
                      <Heart className={`w-4 h-4 ${reward.isFavorite ? 'fill-orange-400 text-orange-400' : ''}`} />
                    </button>
                    <div className="absolute bottom-4 left-5 right-5 text-white">
                      <p className="text-xs font-mono tabular-nums text-white/85">
                        Streak #{reward.streakAchieved} · {reward.goalTitle}
                      </p>
                      <h3 className="font-display text-xl font-semibold mt-0.5">{reward.title}</h3>
                    </div>
                  </div>
                  <div className="p-5 space-y-3.5">
                    <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">{reward.affirmation}</p>
                    <blockquote className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                      <p className="text-xs italic text-slate-700 dark:text-slate-200 leading-relaxed">&ldquo;{reward.quote}&rdquo;</p>
                      <footer className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">— {reward.quoteAuthor}</footer>
                    </blockquote>
                    <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                      <p><span className="font-semibold text-orange-700 dark:text-amber-300">Ritual:</span> {reward.microAction}</p>
                      <p><span className="font-semibold text-slate-900 dark:text-white">Gratitude:</span> {reward.gratitudePrompt}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
