import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export type RewardTheme = 'affirmation' | 'gratitude' | 'ritual' | 'inspiration' | 'sunrise';
export type RewardImageKey = 'sunrise' | 'hearth' | 'botanical' | 'lantern';
export type GoalStatus = 'active' | 'completed';

export interface StreakGoal {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  targetStreak: number;
  rewardTheme: RewardTheme;
  status: GoalStatus;
  isPrimary: boolean;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PositivityReward {
  id: string;
  ownerId: string;
  goalId: string;
  goalTitle: string;
  streakAchieved: number;
  title: string;
  affirmation: string;
  quote: string;
  quoteAuthor: string;
  microAction: string;
  gratitudePrompt: string;
  imageKey: RewardImageKey;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RewardGenerationResult {
  title: string;
  affirmation: string;
  quote: string;
  quoteAuthor: string;
  microAction: string;
  gratitudePrompt: string;
  imageKey: RewardImageKey;
}

export interface GoalPreset {
  id: string;
  title: string;
  description: string;
  targetStreak: number;
  rewardTheme: RewardTheme;
  imageKey: RewardImageKey;
}

export const REWARD_IMAGES: Record<RewardImageKey, { src: string; alt: string; gradient: string }> = {
  sunrise: {
    src: '/src/assets/images/reward_sunrise_keepsake_1797739282573.jpg',
    alt: 'Golden hour sunrise over calm misty rolling hills',
    gradient: 'from-amber-200 via-orange-100 to-stone-100',
  },
  hearth: {
    src: '/src/assets/images/reward_hearth_keepsake_1797739281896.jpg',
    alt: 'Warm glowing amber embers rising into soft darkness',
    gradient: 'from-stone-900 via-amber-950 to-orange-900',
  },
  botanical: {
    src: '/src/assets/images/reward_botanical_keepsake_1797739281744.jpg',
    alt: 'Morning sunlight filtering through green leaves onto linen wall',
    gradient: 'from-emerald-100 via-stone-100 to-amber-50',
  },
  lantern: {
    src: '/src/assets/images/reward_lantern_keepsake_1797739281691.jpg',
    alt: 'Glowing paper lantern suspended over calm twilight water',
    gradient: 'from-slate-800 via-indigo-950 to-amber-900',
  },
};

export const REWARD_THEME_LABELS: Record<RewardTheme, { label: string; detail: string }> = {
  affirmation: { label: 'Self-Affirmation', detail: 'Empowering words to anchor your confidence' },
  gratitude: { label: 'Gratitude Reflection', detail: 'Gentle prompts that brighten your perspective' },
  ritual: { label: 'Mindful Micro-Ritual', detail: 'A quick 2-minute reset to lift your energy' },
  inspiration: { label: 'Inspiring Perspective', detail: 'Memorable wisdom tailored to your recent mood' },
  sunrise: { label: 'Fresh Start Boost', detail: 'Optimistic encouragement for your next chapter' },
};

export const GOAL_PRESETS: GoalPreset[] = [
  {
    id: 'preset-spark-3',
    title: 'First Spark',
    description: 'Complete 3 mood analyses (text, face, or voice) to ignite your streak and unlock your first positivity keepsake.',
    targetStreak: 3,
    rewardTheme: 'affirmation',
    imageKey: 'hearth',
  },
  {
    id: 'preset-warmth-5',
    title: 'Steady Warmth',
    description: 'Build a streak of 5 check-ins to reveal a personalized 2-minute joy ritual.',
    targetStreak: 5,
    rewardTheme: 'ritual',
    imageKey: 'botanical',
  },
  {
    id: 'preset-glow-10',
    title: 'Golden Glow',
    description: 'Reach 10 analyses to earn an uplifting gratitude keepsake shaped by your recent mood trend.',
    targetStreak: 10,
    rewardTheme: 'gratitude',
    imageKey: 'sunrise',
  },
  {
    id: 'preset-lantern-15',
    title: 'Night Lantern',
    description: 'Sustain 15 mood check-ins to unlock a calm twilight perspective reward.',
    targetStreak: 15,
    rewardTheme: 'inspiration',
    imageKey: 'lantern',
  },
  {
    id: 'preset-hearth-25',
    title: 'Radiant Hearth',
    description: 'Hit 25 mood analyses to celebrate a deep habit of emotional awareness.',
    targetStreak: 25,
    rewardTheme: 'sunrise',
    imageKey: 'sunrise',
  },
  {
    id: 'preset-bonfire-50',
    title: 'Unbreakable Flame',
    description: 'Reach 50 total streak analyses for a landmark positivity collection piece.',
    targetStreak: 50,
    rewardTheme: 'affirmation',
    imageKey: 'hearth',
  },
];

export function getFlameTier(streakCount: number) {
  if (streakCount >= 25) {
    return {
      name: 'Solar Blaze',
      scale: 1.16,
      outerColor: '#DC2626',
      midColor: '#F97316',
      coreColor: '#FEF08A',
      glowColor: 'rgba(249, 115, 22, 0.55)',
      description: 'Maximum flame intensity — your self-awareness habit is thriving.',
    };
  }
  if (streakCount >= 10) {
    return {
      name: 'Golden Flame',
      scale: 1.09,
      outerColor: '#EA580C',
      midColor: '#FB923C',
      coreColor: '#FEF3C7',
      glowColor: 'rgba(251, 146, 60, 0.45)',
      description: 'Strong, steady heat fueled by consistent reflection.',
    };
  }
  if (streakCount >= 3) {
    return {
      name: 'Bright Ember',
      scale: 1.02,
      outerColor: '#EA580C',
      midColor: '#F59E0B',
      coreColor: '#FDE68A',
      glowColor: 'rgba(245, 158, 11, 0.36)',
      description: 'Your streak is catching nicely — keep feeding the flame.',
    };
  }
  if (streakCount >= 1) {
    return {
      name: 'Kindling Spark',
      scale: 0.94,
      outerColor: '#C2410C',
      midColor: '#F97316',
      coreColor: '#FED7AA',
      glowColor: 'rgba(234, 88, 12, 0.28)',
      description: 'The fire is lit. Every text, face, or voice analysis grows the flame.',
    };
  }
  return {
    name: 'Dormant Coal',
    scale: 0.78,
    outerColor: '#78716C',
    midColor: '#A8A29E',
    coreColor: '#D6D3D1',
    glowColor: 'rgba(168, 162, 158, 0.14)',
    description: 'Run your first mood analysis to ignite the fire counter.',
  };
}

function isoFromField(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function fetchStreakData(uid: string): Promise<{
  goals: StreakGoal[];
  rewards: PositivityReward[];
}> {
  const goalsPath = `users/${uid}/streakGoals`;
  const rewardsPath = `users/${uid}/positivityRewards`;

  let goals: StreakGoal[] = [];
  let rewards: PositivityReward[] = [];

  try {
    const q = query(
      collection(db, goalsPath),
      where('ownerId', '==', uid),
      orderBy('targetStreak', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    goals = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        targetStreak: Number(data.targetStreak ?? 3),
        rewardTheme: (data.rewardTheme ?? 'affirmation') as RewardTheme,
        status: data.status === 'completed' ? 'completed' : 'active',
        isPrimary: Boolean(data.isPrimary),
        completedAt: data.completedAt ? isoFromField(data.completedAt) : null,
        createdAt: isoFromField(data.createdAt),
        updatedAt: isoFromField(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, goalsPath);
  }

  try {
    const q = query(
      collection(db, rewardsPath),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    rewards = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        goalId: String(data.goalId ?? ''),
        goalTitle: String(data.goalTitle ?? ''),
        streakAchieved: Number(data.streakAchieved ?? 1),
        title: String(data.title ?? ''),
        affirmation: String(data.affirmation ?? ''),
        quote: String(data.quote ?? ''),
        quoteAuthor: String(data.quoteAuthor ?? 'Ember Keepsake'),
        microAction: String(data.microAction ?? ''),
        gratitudePrompt: String(data.gratitudePrompt ?? ''),
        imageKey: (data.imageKey ?? 'sunrise') as RewardImageKey,
        isFavorite: Boolean(data.isFavorite),
        createdAt: isoFromField(data.createdAt),
        updatedAt: isoFromField(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, rewardsPath);
  }

  return { goals, rewards };
}

export async function createStreakGoal(
  uid: string,
  payload: { title: string; description: string; targetStreak: number; rewardTheme: RewardTheme },
  existingGoals: StreakGoal[]
): Promise<StreakGoal> {
  const goalId = generateId('gl');
  const safeTitle = payload.title.trim().slice(0, 80) || 'Streak Goal';
  const safeDescription = payload.description.trim().slice(0, 240) || 'Keep checking in to unlock your reward.';
  const safeTarget = Math.max(1, Math.min(1000, Math.round(payload.targetStreak)));
  const path = `users/${uid}/streakGoals/${goalId}`;

  try {
    const batch = writeBatch(db);
    for (const g of existingGoals) {
      if (g.status === 'active' && g.isPrimary) {
        batch.update(doc(db, 'users', uid, 'streakGoals', g.id), {
          isPrimary: false,
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.set(doc(db, 'users', uid, 'streakGoals', goalId), {
      ownerId: uid,
      title: safeTitle,
      description: safeDescription,
      targetStreak: safeTarget,
      rewardTheme: payload.rewardTheme,
      status: 'active',
      isPrimary: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return {
    id: goalId,
    ownerId: uid,
    title: safeTitle,
    description: safeDescription,
    targetStreak: safeTarget,
    rewardTheme: payload.rewardTheme,
    status: 'active',
    isPrimary: true,
    completedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function setPrimaryStreakGoal(
  uid: string,
  goalId: string,
  existingGoals: StreakGoal[]
): Promise<void> {
  const path = `users/${uid}/streakGoals/${goalId}`;
  try {
    const batch = writeBatch(db);
    for (const g of existingGoals) {
      if (g.status !== 'active') continue;
      const shouldBePrimary = g.id === goalId;
      if (g.isPrimary !== shouldBePrimary) {
        batch.update(doc(db, 'users', uid, 'streakGoals', g.id), {
          isPrimary: shouldBePrimary,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStreakGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/streakGoals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'streakGoals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function completeGoalAndSaveReward(
  uid: string,
  goal: StreakGoal,
  streakAchieved: number,
  rewardData: RewardGenerationResult
): Promise<PositivityReward> {
  const rewardId = generateId('rw');
  const path = `users/${uid}/positivityRewards/${rewardId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'streakGoals', goal.id), {
      status: 'completed',
      isPrimary: false,
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'positivityRewards', rewardId), {
      ownerId: uid,
      goalId: goal.id,
      goalTitle: goal.title.slice(0, 80),
      streakAchieved: Math.max(1, Math.round(streakAchieved)),
      title: rewardData.title.slice(0, 100),
      affirmation: rewardData.affirmation.slice(0, 400),
      quote: rewardData.quote.slice(0, 300),
      quoteAuthor: rewardData.quoteAuthor.slice(0, 80),
      microAction: rewardData.microAction.slice(0, 300),
      gratitudePrompt: rewardData.gratitudePrompt.slice(0, 300),
      imageKey: rewardData.imageKey,
      isFavorite: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  const nowIso = new Date().toISOString();
  return {
    id: rewardId,
    ownerId: uid,
    goalId: goal.id,
    goalTitle: goal.title,
    streakAchieved,
    ...rewardData,
    isFavorite: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function togglePositivityRewardFavorite(
  uid: string,
  rewardId: string,
  nextValue: boolean
): Promise<void> {
  const path = `users/${uid}/positivityRewards/${rewardId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'positivityRewards', rewardId), {
      isFavorite: nextValue,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

const GUEST_STREAK_KEY = 'mood-tracker-guest-streak-v1';

export function loadGuestStreakState(): { goals: StreakGoal[]; rewards: PositivityReward[] } {
  try {
    const raw = localStorage.getItem(GUEST_STREAK_KEY);
    if (!raw) return { goals: [], rewards: [] };
    const parsed = JSON.parse(raw) as { goals?: StreakGoal[]; rewards?: PositivityReward[] };
    return {
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      rewards: Array.isArray(parsed.rewards) ? parsed.rewards : [],
    };
  } catch {
    return { goals: [], rewards: [] };
  }
}

export function saveGuestStreakState(goals: StreakGoal[], rewards: PositivityReward[]): void {
  try {
    localStorage.setItem(GUEST_STREAK_KEY, JSON.stringify({ goals, rewards }));
  } catch {
    // ignore storage quota errors
  }
}
