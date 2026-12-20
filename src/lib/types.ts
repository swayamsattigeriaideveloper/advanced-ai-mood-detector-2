export type UserRole = 'customer' | 'staff' | 'admin';
export type MoodModality = 'text' | 'facial' | 'voice' | 'multimodal';
export type MoodCategory = 'positive' | 'neutral' | 'challenging' | 'stressed';
export type ReviewStatus = 'none' | 'pending' | 'reviewed' | 'resolved';
export type AuditAction = 'role_updated' | 'entry_reviewed' | 'report_exported' | 'settings_updated';

export interface EmotionScores {
  joy: number;
  calm: number;
  curiosity: number;
  surprise: number;
  sadness: number;
  anger: number;
  anxiety: number;
  fatigue: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  preferredLanguage: string;
  defaultShareWithStaff: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface MoodEntry {
  id: string;
  userId: string;
  authorName: string;
  modality: MoodModality;
  language: string;
  detectedLanguage: string;
  primaryMood: string;
  moodCategory: MoodCategory;
  confidence: number;
  valence: number;
  arousal: number;
  summary: string;
  excerpt: string;
  recommendation: string;
  linguisticCues: string[];
  facialCues: string[];
  vocalCues: string[];
  emotionScores: EmotionScores;
  shareWithStaff: boolean;
  needsFollowUp: boolean;
  reviewStatus: ReviewStatus;
  staffNote: string;
  reviewedBy: string;
  createdAt: Date;
  updatedAt: Date;
  localOnly?: boolean;
}

export interface AnalysisResult {
  modality: MoodModality;
  language: string;
  detectedLanguage: string;
  primaryMood: string;
  moodCategory: MoodCategory;
  confidence: number;
  valence: number;
  arousal: number;
  summary: string;
  excerpt: string;
  linguisticCues: string[];
  facialCues: string[];
  vocalCues: string[];
  recommendation: string;
  emotionScores: EmotionScores;
}

export interface VoiceConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  transcript: string;
  detectedMood: string;
  moodCategory?: MoodCategory;
  valence: number;
  arousal?: number;
  confidence?: number;
  vocalTone: string;
  vocalCues?: string[];
  linguisticCues?: string[];
  recommendation?: string;
  emotionScores?: EmotionScores;
  detectedLanguage?: string;
  audioDataUrl?: string;
  createdAt: Date;
}

export interface VoiceConversationSession {
  id: string;
  userId: string;
  title: string;
  language: string;
  turnCount: number;
  latestMood: string;
  avgValence: number;
  shareWithStaff: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  targetUid: string;
  action: AuditAction;
  detail: string;
  createdAt: Date;
}

export const FIELD_LIMITS = {
  id: 128,
  displayName: 120,
  email: 200,
  photoURL: 500,
  language: 64,
  primaryMood: 48,
  summary: 1200,
  excerpt: 500,
  recommendation: 600,
  staffNote: 600,
  transcript: 1500,
  vocalTone: 160,
  auditDetail: 400,
  maxCues: 8,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, FIELD_LIMITS.id);
  return cleaned || `id_${Date.now()}`;
}

export function clampText(raw: string, maxLen: number): string {
  return raw.trim().slice(0, maxLen);
}

export function safeHttpsUrl(raw?: string | null): string {
  if (!raw) return '';
  return raw.startsWith('https://') ? raw.slice(0, FIELD_LIMITS.photoURL) : '';
}

export const ROLE_LABELS: Record<UserRole, string> = {
  customer: 'Customer',
  staff: 'Staff',
  admin: 'Admin / Owner',
};

export const MOOD_CATEGORY_META: Record<
  MoodCategory,
  { label: string; color: string; bgClass: string; textClass: string; borderClass: string }
> = {
  positive: {
    label: 'Positive',
    color: '#10B981',
    bgClass: 'bg-emerald-500/10 dark:bg-emerald-400/15',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-500/30',
  },
  neutral: {
    label: 'Balanced',
    color: '#0EA5E9',
    bgClass: 'bg-sky-500/10 dark:bg-sky-400/15',
    textClass: 'text-sky-700 dark:text-sky-300',
    borderClass: 'border-sky-500/30',
  },
  challenging: {
    label: 'Low / Challenging',
    color: '#F59E0B',
    bgClass: 'bg-amber-500/10 dark:bg-amber-400/15',
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-500/30',
  },
  stressed: {
    label: 'Stressed / High Alert',
    color: '#F43F5E',
    bgClass: 'bg-rose-500/10 dark:bg-rose-400/15',
    textClass: 'text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-500/30',
  },
};

export const EMOTION_KEYS: Array<{ key: keyof EmotionScores; label: string; color: string }> = [
  { key: 'joy', label: 'Joy', color: '#10B981' },
  { key: 'calm', label: 'Calm', color: '#0EA5E9' },
  { key: 'curiosity', label: 'Curiosity', color: '#6366F1' },
  { key: 'surprise', label: 'Surprise', color: '#8B5CF6' },
  { key: 'sadness', label: 'Sadness', color: '#3B82F6' },
  { key: 'anger', label: 'Anger', color: '#F43F5E' },
  { key: 'anxiety', label: 'Anxiety', color: '#F59E0B' },
  { key: 'fatigue', label: 'Fatigue', color: '#64748B' },
];
