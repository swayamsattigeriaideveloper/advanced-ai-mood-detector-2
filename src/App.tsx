import React, { useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  Flame,
  Mic,
  Users,
  ShieldCheck,
  Sun,
  Moon,
  Download,
  LogIn,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  ensureUserProfile,
  fetchUserMoodEntries,
  fetchStaffMoodEntries,
  fetchAdminMoodEntries,
  fetchAllUsersAdmin,
  fetchAuditLogsAdmin,
  saveMoodEntry,
  updateEntryConsent,
  deleteMoodEntry,
  staffReviewMoodEntry,
  adminUpdateUserRole,
  recordReportExportAudit,
  updateUserPreferences,
  createOrUpdateVoiceConversation,
} from './lib/firestoreService';
import {
  ROLE_LABELS,
  type AnalysisResult,
  type AuditLog,
  type MoodEntry,
  type ReviewStatus,
  type UserProfile,
  type UserRole,
  type VoiceConversationTurn,
} from './lib/types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MoodAnalyzer } from './components/MoodAnalyzer';
import { VoiceConversationPanel } from './components/VoiceConversationPanel';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { StaffDashboard } from './components/StaffDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { ExportReportModal } from './components/ExportReportModal';
import { StreakDashboard } from './components/StreakDashboard';
import { RewardCelebrationModal } from './components/RewardCelebrationModal';
import {
  completeGoalAndSaveReward,
  createStreakGoal,
  deleteStreakGoal,
  fetchStreakData,
  loadGuestStreakState,
  saveGuestStreakState,
  setPrimaryStreakGoal,
  togglePositivityRewardFavorite,
  type GoalPreset,
  type PositivityReward,
  type RewardGenerationResult,
  type RewardTheme,
  type StreakGoal,
} from './lib/streakService';

type ViewId = 'analyzer' | 'voice' | 'analytics' | 'streaks' | 'staff' | 'admin';

function MainApp() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mood-tracker-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [view, setView] = useState<ViewId>('analyzer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Workspace preferences
  const [selectedLanguage, setSelectedLanguage] = useState('Auto-detect');

  // Data collections
  const [personalEntries, setPersonalEntries] = useState<MoodEntry[]>([]);
  const [localEntries, setLocalEntries] = useState<MoodEntry[]>([]);
  const [staffEntries, setStaffEntries] = useState<MoodEntry[]>([]);
  const [adminEntries, setAdminEntries] = useState<MoodEntry[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Export modal state
  const [exportModal, setExportModal] = useState<{
    open: boolean;
    entries: MoodEntry[];
    scope: string;
  }>({ open: false, entries: [], scope: 'Personal' });

  // Fire streak, goals, and positivity rewards state
  const [streakGoals, setStreakGoals] = useState<StreakGoal[]>([]);
  const [positivityRewards, setPositivityRewards] = useState<PositivityReward[]>([]);
  const [streakBurstKey, setStreakBurstKey] = useState(0);
  const [celebrationReward, setCelebrationReward] = useState<PositivityReward | null>(null);
  const [claimingGoalId, setClaimingGoalId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('mood-tracker-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user) {
        try {
          const prof = await ensureUserProfile(user);
          setProfile(prof);
          setSelectedLanguage(prof.preferredLanguage || 'Auto-detect');
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to load user profile.');
          setProfile(null);
        }
      } else {
        setProfile(null);
        setPersonalEntries([]);
        setStaffEntries([]);
        setAdminEntries([]);
        setAdminUsers([]);
        setAuditLogs([]);
        setView((prev) => (prev === 'staff' || prev === 'admin' ? 'analyzer' : prev));
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadPersonalData = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const [list, streakData] = await Promise.all([
        fetchUserMoodEntries(uid),
        fetchStreakData(uid),
      ]);
      setPersonalEntries(list);
      setStreakGoals(streakData.goals);
      setPositivityRewards(streakData.rewards);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load mood history.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Load guest streak goals & rewards when signed out
  useEffect(() => {
    if (!authReady || profile) return;
    const guest = loadGuestStreakState();
    setStreakGoals(guest.goals);
    setPositivityRewards(guest.rewards);
  }, [authReady, profile]);

  useEffect(() => {
    if (!authReady || profile) return;
    saveGuestStreakState(streakGoals, positivityRewards);
  }, [authReady, profile, streakGoals, positivityRewards]);

  const loadStaffData = useCallback(async () => {
    setLoadingData(true);
    try {
      const list = await fetchStaffMoodEntries();
      setStaffEntries(list);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load staff queue.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [users, entries, logs] = await Promise.all([
        fetchAllUsersAdmin(),
        fetchAdminMoodEntries(),
        fetchAuditLogsAdmin(),
      ]);
      setAdminUsers(users);
      setAdminEntries(entries);
      setAuditLogs(logs);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !profile) return;
    loadPersonalData(profile.uid);
    if (profile.role === 'staff' || profile.role === 'admin') {
      loadStaffData();
    }
    if (profile.role === 'admin') {
      loadAdminData();
    }
  }, [authReady, profile, loadPersonalData, loadStaffData, loadAdminData]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('analyzer');
    setMobileMenuOpen(false);
  };

  const handleLanguageChange = async (lang: string) => {
    setSelectedLanguage(lang);
    if (profile) {
      try {
        await updateUserPreferences(profile.uid, { preferredLanguage: lang });
      } catch {
        // non-blocking preference save
      }
    }
  };

  const unlockRewardForGoal = useCallback(
    async (goal: StreakGoal, streakAchieved: number, recentMoods: string[]) => {
      try {
        const res = await fetch('/api/rewards/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goalTitle: goal.title,
            streakAchieved,
            rewardTheme: goal.rewardTheme,
            recentMoods,
          }),
        });
        const data = (await res.json()) as RewardGenerationResult & { error?: string };
        if (!res.ok) throw new Error(data.error || 'Could not generate positivity reward.');

        let savedReward: PositivityReward;
        if (profile) {
          savedReward = await completeGoalAndSaveReward(profile.uid, goal, streakAchieved, data);
        } else {
          const nowIso = new Date().toISOString();
          savedReward = {
            id: `rw_${Date.now().toString(36)}`,
            ownerId: 'guest',
            goalId: goal.id,
            goalTitle: goal.title,
            streakAchieved,
            ...data,
            isFavorite: false,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
        }

        const completedAt = new Date().toISOString();
        setStreakGoals((prev) =>
          prev.map((g) =>
            g.id === goal.id
              ? { ...g, status: 'completed', isPrimary: false, completedAt, updatedAt: completedAt }
              : g
          )
        );
        setPositivityRewards((prev) => [savedReward, ...prev]);
        setCelebrationReward(savedReward);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to unlock positivity reward.');
      }
    },
    [profile]
  );

  const checkGoalsAfterAnalysis = useCallback(
    async (nextEntries: MoodEntry[]) => {
      const nextCount = nextEntries.length;
      setStreakBurstKey((k) => k + 1);
      const completedGoal = streakGoals.find(
        (g) => g.status === 'active' && nextCount >= g.targetStreak
      );
      if (completedGoal) {
        const recentMoods = nextEntries.slice(0, 5).map((e) => e.primaryMood);
        await unlockRewardForGoal(completedGoal, nextCount, recentMoods);
      }
    },
    [streakGoals, unlockRewardForGoal]
  );

  const handleAnalysisSaved = async (
    result: AnalysisResult,
    shareWithStaff: boolean
  ): Promise<MoodEntry | null> => {
    if (profile) {
      const saved = await saveMoodEntry(profile, result, shareWithStaff);
      const nextList = [saved, ...personalEntries];
      setPersonalEntries(nextList);
      if (shareWithStaff && (profile.role === 'staff' || profile.role === 'admin')) {
        setStaffEntries((prev) => [saved, ...prev]);
      }
      if (profile.role === 'admin') {
        setAdminEntries((prev) => [saved, ...prev]);
      }
      void checkGoalsAfterAnalysis(nextList);
      return saved;
    }

    const now = new Date();
    const localEntry: MoodEntry = {
      ...result,
      id: `local_${Date.now()}`,
      userId: 'guest',
      authorName: 'Guest Session',
      shareWithStaff: false,
      needsFollowUp: false,
      reviewStatus: 'none',
      staffNote: '',
      reviewedBy: '',
      createdAt: now,
      updatedAt: now,
      localOnly: true,
    };
    const nextLocal = [localEntry, ...localEntries];
    setLocalEntries(nextLocal);
    void checkGoalsAfterAnalysis(nextLocal);
    return localEntry;
  };

  const handleVoiceTurnComplete = async (
    userTurn: VoiceConversationTurn,
    assistantTurn: VoiceConversationTurn,
    moodResult: AnalysisResult,
    existingConvId: string | null,
    totalTurns: number,
    avgValence: number
  ): Promise<string | null> => {
    const share = profile?.defaultShareWithStaff ?? false;
    await handleAnalysisSaved(moodResult, share);
    if (!profile) return null;
    try {
      return await createOrUpdateVoiceConversation(
        profile,
        existingConvId,
        selectedLanguage,
        userTurn,
        assistantTurn,
        totalTurns,
        avgValence,
        share
      );
    } catch {
      return existingConvId;
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    await deleteMoodEntry(entryId);
    setPersonalEntries((prev) => prev.filter((e) => e.id !== entryId));
    setStaffEntries((prev) => prev.filter((e) => e.id !== entryId));
    setAdminEntries((prev) => prev.filter((e) => e.id !== entryId));
  };

  const handleToggleShare = async (entry: MoodEntry) => {
    const nextShare = !entry.shareWithStaff;
    await updateEntryConsent(entry.id, nextShare, entry.needsFollowUp);
    setPersonalEntries((prev) =>
      prev.map((e) => (e.id === entry.id ? { ...e, shareWithStaff: nextShare } : e))
    );
    if (profile?.role === 'staff' || profile?.role === 'admin') {
      loadStaffData();
    }
  };

  const handleStaffReview = async (
    entry: MoodEntry,
    status: ReviewStatus,
    note: string,
    needsFollowUp: boolean
  ) => {
    if (!profile) return;
    await staffReviewMoodEntry(profile, entry.id, status, note, needsFollowUp, entry.userId);
    setStaffEntries((prev) =>
      prev.map((e) =>
        e.id === entry.id
          ? { ...e, reviewStatus: status, staffNote: note, needsFollowUp, reviewedBy: profile.uid }
          : e
      )
    );
    if (profile.role === 'admin') {
      loadAdminData();
    }
  };

  const handleAdminRoleChange = async (target: UserProfile, newRole: UserRole) => {
    if (!profile) return;
    await adminUpdateUserRole(profile, target, newRole);
    setAdminUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role: newRole } : u)));
    const logs = await fetchAuditLogsAdmin();
    setAuditLogs(logs);
  };

  const activeEntries = profile ? personalEntries : localEntries;
  const activePrimaryGoal =
    streakGoals.find((g) => g.status === 'active' && g.isPrimary) ??
    streakGoals.find((g) => g.status === 'active') ??
    null;

  const handleCreateGoal = async (payload: {
    title: string;
    description: string;
    targetStreak: number;
    rewardTheme: RewardTheme;
  }) => {
    setAuthError(null);
    if (profile) {
      const created = await createStreakGoal(profile.uid, payload, streakGoals);
      setStreakGoals((prev) =>
        [
          ...prev.map((g) => (g.status === 'active' ? { ...g, isPrimary: false } : g)),
          created,
        ].sort((a, b) => a.targetStreak - b.targetStreak)
      );
      return;
    }
    const nowIso = new Date().toISOString();
    const created: StreakGoal = {
      id: `gl_${Date.now().toString(36)}`,
      ownerId: 'guest',
      title: payload.title,
      description: payload.description,
      targetStreak: payload.targetStreak,
      rewardTheme: payload.rewardTheme,
      status: 'active',
      isPrimary: true,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setStreakGoals((prev) =>
      [
        ...prev.map((g) => (g.status === 'active' ? { ...g, isPrimary: false } : g)),
        created,
      ].sort((a, b) => a.targetStreak - b.targetStreak)
    );
  };

  const handleSelectPreset = async (preset: GoalPreset) => {
    await handleCreateGoal({
      title: preset.title,
      description: preset.description,
      targetStreak: preset.targetStreak,
      rewardTheme: preset.rewardTheme,
    });
  };

  const handleSetPrimaryGoal = async (goalId: string) => {
    if (profile) {
      await setPrimaryStreakGoal(profile.uid, goalId, streakGoals);
    }
    setStreakGoals((prev) =>
      prev.map((g) => (g.status === 'active' ? { ...g, isPrimary: g.id === goalId } : g))
    );
  };

  const handleDeleteGoal = async (goalId: string) => {
    if (profile) {
      await deleteStreakGoal(profile.uid, goalId);
    }
    setStreakGoals((prev) => prev.filter((g) => g.id !== goalId));
  };

  const handleClaimGoal = async (goal: StreakGoal) => {
    setClaimingGoalId(goal.id);
    try {
      const recentMoods = activeEntries.slice(0, 5).map((e) => e.primaryMood);
      await unlockRewardForGoal(goal, activeEntries.length, recentMoods);
    } finally {
      setClaimingGoalId(null);
    }
  };

  const handleToggleFavoriteReward = async (rewardId: string, nextValue: boolean) => {
    if (profile) {
      await togglePositivityRewardFavorite(profile.uid, rewardId, nextValue);
    }
    setPositivityRewards((prev) =>
      prev.map((r) => (r.id === rewardId ? { ...r, isFavorite: nextValue } : r))
    );
  };

  const openExport = (entries: MoodEntry[], scope: string) => {
    setExportModal({ open: true, entries, scope });
  };

  const role: UserRole | null = profile?.role ?? null;
  const canAccessStaff = role === 'staff' || role === 'admin';
  const canAccessAdmin = role === 'admin';

  const navItems: Array<{ id: ViewId; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }> = [
    { id: 'analyzer', label: 'Analyzer', icon: Activity, visible: true },
    { id: 'voice', label: 'Voice Chat', icon: Mic, visible: true },
    { id: 'streaks', label: 'Streaks', icon: Flame, visible: true },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, visible: true },
    { id: 'staff', label: 'Staff Desk', icon: Users, visible: canAccessStaff },
    { id: 'admin', label: 'Admin Panel', icon: ShieldCheck, visible: canAccessAdmin },
  ];

  const handleNav = (id: ViewId) => {
    setView(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleNav('analyzer')}
            className="text-left group cursor-pointer"
          >
            <div className="font-display font-extrabold text-base tracking-tight leading-snug text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
              Advanced AI
              <span className="block text-indigo-600 dark:text-indigo-400">Mood Tracker</span>
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <button
            type="button"
            onClick={() => handleNav('streaks')}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-orange-500/10 border border-orange-500/25 text-xs font-medium text-orange-700 dark:text-orange-300 hover:bg-orange-500/15 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500" />
              Fire Streak
            </span>
            <span className="font-mono font-bold tabular-nums">{activeEntries.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </span>
          </button>

          {firebaseUser && profile ? (
            <div className="space-y-2.5">
              <div className="px-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {profile.displayName}
                </div>
                <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                  {ROLE_LABELS[profile.role]}
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (compact single-row) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display font-bold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              ADVANCED AI MOOD TRACKER
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('streaks')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/25 text-xs font-semibold text-orange-700 dark:text-orange-300 hover:bg-orange-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              <span className="font-mono tabular-nums">{activeEntries.length}</span>
            </button>
            <button
              type="button"
              onClick={() => openExport(activeEntries, profile ? 'Personal' : 'Session')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-500" />
              Export Report
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            </button>
            {!firebaseUser && (
              <button
                type="button"
                onClick={handleSignIn}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 space-y-6">
          {authError && (
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm flex items-center justify-between gap-4">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-xs underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {view === 'analyzer' && (
            <MoodAnalyzer
              selectedLanguage={selectedLanguage}
              onLanguageChange={handleLanguageChange}
              defaultShareWithStaff={profile?.defaultShareWithStaff ?? false}
              isSignedIn={Boolean(profile)}
              onSignIn={handleSignIn}
              onAnalysisSaved={handleAnalysisSaved}
              onDeleteEntry={profile ? handleDeleteEntry : undefined}
              onOpenVoiceChat={() => handleNav('voice')}
            />
          )}

          {view === 'voice' && (
            <VoiceConversationPanel
              selectedLanguage={selectedLanguage}
              onLanguageChange={handleLanguageChange}
              shareWithStaff={profile?.defaultShareWithStaff ?? false}
              onTurnComplete={handleVoiceTurnComplete}
            />
          )}

          {view === 'streaks' && (
            <StreakDashboard
              entries={activeEntries}
              goals={streakGoals}
              rewards={positivityRewards}
              activeGoal={activePrimaryGoal}
              burstKey={streakBurstKey}
              claimingGoalId={claimingGoalId}
              onStartAnalysis={() => handleNav('analyzer')}
              onSelectPreset={handleSelectPreset}
              onCreateCustomGoal={handleCreateGoal}
              onSetPrimaryGoal={handleSetPrimaryGoal}
              onDeleteGoal={handleDeleteGoal}
              onClaimGoal={handleClaimGoal}
              onToggleFavoriteReward={handleToggleFavoriteReward}
            />
          )}

          {view === 'analytics' && (
            <AnalyticsDashboard
              title="Mood Analytics Dashboard"
              subtitle={
                profile
                  ? `Personal trends across text, facial, and voice check-ins for ${profile.displayName}.`
                  : 'Showing current session results. Sign in with Google to save trends permanently across devices.'
              }
              entries={activeEntries}
              loading={loadingData}
              onStartAnalysis={() => handleNav('analyzer')}
              onExportReport={(filtered) => openExport(filtered, profile ? 'Personal' : 'Session')}
              onToggleShare={profile ? handleToggleShare : undefined}
              onDeleteEntry={profile ? handleDeleteEntry : undefined}
            />
          )}

          {view === 'staff' && profile && canAccessStaff && (
            <StaffDashboard
              profile={profile}
              entries={staffEntries}
              loading={loadingData}
              onRefresh={loadStaffData}
              onReviewEntry={handleStaffReview}
              onExportReport={(filtered) => openExport(filtered, 'Staff-Cohort')}
            />
          )}

          {view === 'admin' && profile && canAccessAdmin && (
            <AdminDashboard
              profile={profile}
              users={adminUsers}
              entries={adminEntries}
              auditLogs={auditLogs}
              loading={loadingData}
              onRefresh={loadAdminData}
              onUpdateUserRole={handleAdminRoleChange}
              onExportReport={(filtered) => openExport(filtered, 'Organization-Admin')}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation (compact, <= 56px) */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-2 no-print">
          {navItems
            .filter((item) => item.visible)
            .slice(0, 5)
            .map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-11 rounded-lg text-[11px] font-medium transition-colors ${
                    active
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate">{item.label.split(' ')[0]}</span>
                </button>
              );
            })}
        </nav>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between h-full">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-slate-900 dark:text-white">
                  ADVANCED AI MOOD TRACKER
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1">
                {navItems
                  .filter((item) => item.visible)
                  .map((item) => {
                    const Icon = item.icon;
                    const active = view === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </button>
                    );
                  })}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openExport(activeEntries, profile ? 'Personal' : 'Session');
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                >
                  <Download className="w-4 h-4" />
                  Export Report
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              {firebaseUser && profile ? (
                <>
                  <div className="px-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {profile.displayName}
                    </div>
                    <div className="text-xs text-indigo-600 dark:text-indigo-400">
                      {ROLE_LABELS[profile.role]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-600 dark:text-slate-300"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
                >
                  <LogIn className="w-4 h-4" />
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ExportReportModal
        open={exportModal.open}
        onClose={() => setExportModal((prev) => ({ ...prev, open: false }))}
        entries={exportModal.entries}
        scopeLabel={exportModal.scope}
        onExportLogged={() => {
          if (profile) {
            recordReportExportAudit(profile, exportModal.scope, exportModal.entries.length).catch(
              () => {}
            );
          }
        }}
      />

      <RewardCelebrationModal
        reward={celebrationReward}
        onClose={() => setCelebrationReward(null)}
        onChooseNextGoal={() => {
          setCelebrationReward(null);
          handleNav('streaks');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
