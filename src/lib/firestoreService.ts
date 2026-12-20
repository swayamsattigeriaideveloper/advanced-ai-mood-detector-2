import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  db,
  BOOTSTRAP_OWNER_EMAIL,
  OperationType,
  handleFirestoreError,
} from './firebase';
import {
  type UserProfile,
  type UserRole,
  type MoodEntry,
  type AnalysisResult,
  type ReviewStatus,
  type AuditLog,
  type VoiceConversationSession,
  type VoiceConversationTurn,
  FIELD_LIMITS,
  clampText,
  sanitizeId,
  safeHttpsUrl,
} from './types';

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') return new Date(val);
  return new Date();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

function mapUserProfile(data: Record<string, unknown>, fallbackUid: string): UserProfile {
  const roleVal = String(data.role || 'customer');
  const role: UserRole = roleVal === 'admin' || roleVal === 'staff' ? roleVal : 'customer';
  return {
    uid: String(data.uid || fallbackUid),
    displayName: String(data.displayName || 'User'),
    email: String(data.email || ''),
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
    role,
    preferredLanguage: String(data.preferredLanguage || 'Auto-detect'),
    defaultShareWithStaff: Boolean(data.defaultShareWithStaff),
    createdAt: data.createdAt ? toDate(data.createdAt) : null,
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : null,
  };
}

function mapMoodEntry(id: string, data: Record<string, unknown>): MoodEntry {
  const rawScores = (data.emotionScores as Record<string, unknown>) || {};
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const strArr = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  const mod = String(data.modality || 'text');
  const cat = String(data.moodCategory || 'neutral');
  const rev = String(data.reviewStatus || 'none');

  return {
    id,
    userId: String(data.userId || ''),
    authorName: String(data.authorName || 'Member'),
    modality: mod === 'facial' || mod === 'voice' || mod === 'multimodal' ? mod : 'text',
    language: String(data.language || 'Auto-detect'),
    detectedLanguage: String(data.detectedLanguage || 'English'),
    primaryMood: String(data.primaryMood || 'Neutral'),
    moodCategory:
      cat === 'positive' || cat === 'challenging' || cat === 'stressed' ? cat : 'neutral',
    confidence: num(data.confidence),
    valence: num(data.valence),
    arousal: num(data.arousal),
    summary: String(data.summary || ''),
    excerpt: String(data.excerpt || ''),
    recommendation: String(data.recommendation || ''),
    linguisticCues: strArr(data.linguisticCues),
    facialCues: strArr(data.facialCues),
    vocalCues: strArr(data.vocalCues),
    emotionScores: {
      joy: num(rawScores.joy),
      calm: num(rawScores.calm),
      curiosity: num(rawScores.curiosity),
      surprise: num(rawScores.surprise),
      sadness: num(rawScores.sadness),
      anger: num(rawScores.anger),
      anxiety: num(rawScores.anxiety),
      fatigue: num(rawScores.fatigue),
    },
    shareWithStaff: Boolean(data.shareWithStaff),
    needsFollowUp: Boolean(data.needsFollowUp),
    reviewStatus:
      rev === 'pending' || rev === 'reviewed' || rev === 'resolved' ? rev : 'none',
    staffNote: String(data.staffNote || ''),
    reviewedBy: String(data.reviewedBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapUserProfile(snap.data() as Record<string, unknown>, user.uid);
    }
    const isOwner = Boolean(user.emailVerified && user.email === BOOTSTRAP_OWNER_EMAIL);
    const role: UserRole = isOwner ? 'admin' : 'customer';
    const photo = safeHttpsUrl(user.photoURL);
    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: clampText(user.displayName || user.email?.split('@')[0] || 'Member', FIELD_LIMITS.displayName),
      email: clampText(user.email || '', FIELD_LIMITS.email),
      role,
      preferredLanguage: 'Auto-detect',
      defaultShareWithStaff: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photo) {
      payload.photoURL = photo;
    }
    await setDoc(ref, payload);
    const fresh = await getDoc(ref);
    if (fresh.exists()) {
      return mapUserProfile(fresh.data() as Record<string, unknown>, user.uid);
    }
    return {
      uid: user.uid,
      displayName: String(payload.displayName),
      email: String(payload.email),
      photoURL: photo || undefined,
      role,
      preferredLanguage: 'Auto-detect',
      defaultShareWithStaff: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: { preferredLanguage?: string; defaultShareWithStaff?: boolean; displayName?: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const body: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.preferredLanguage !== undefined) {
      body.preferredLanguage = clampText(updates.preferredLanguage, FIELD_LIMITS.language) || 'Auto-detect';
    }
    if (updates.defaultShareWithStaff !== undefined) {
      body.defaultShareWithStaff = Boolean(updates.defaultShareWithStaff);
    }
    if (updates.displayName !== undefined) {
      body.displayName = clampText(updates.displayName, FIELD_LIMITS.displayName) || 'Member';
    }
    await updateDoc(ref, body);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMoodEntry(
  profile: UserProfile,
  analysis: AnalysisResult,
  shareWithStaff: boolean
): Promise<MoodEntry> {
  const id = makeDocId('mood');
  const path = `moodEntries/${id}`;
  const needsFollowUp =
    analysis.moodCategory === 'stressed' ||
    (analysis.moodCategory === 'challenging' && analysis.valence <= -45);

  const clampNum = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(Number.isFinite(v) ? v : 0)));

  const sanitizeCues = (arr: string[]) =>
    arr.filter((s) => typeof s === 'string' && s.trim()).map((s) => clampText(s, 190)).slice(0, FIELD_LIMITS.maxCues);

  const payload = {
    id,
    userId: profile.uid,
    authorName: clampText(profile.displayName || 'Member', FIELD_LIMITS.displayName),
    modality: analysis.modality,
    language: clampText(analysis.language || 'Auto-detect', FIELD_LIMITS.language),
    detectedLanguage: clampText(analysis.detectedLanguage || 'English', FIELD_LIMITS.language),
    primaryMood: clampText(analysis.primaryMood || 'Neutral', FIELD_LIMITS.primaryMood),
    moodCategory: analysis.moodCategory,
    confidence: clampNum(analysis.confidence, 0, 100),
    valence: clampNum(analysis.valence, -100, 100),
    arousal: clampNum(analysis.arousal, 0, 100),
    summary: clampText(analysis.summary || 'Mood analysis completed.', FIELD_LIMITS.summary),
    excerpt: clampText(analysis.excerpt || '', FIELD_LIMITS.excerpt),
    recommendation: clampText(analysis.recommendation || '', FIELD_LIMITS.recommendation),
    linguisticCues: sanitizeCues(analysis.linguisticCues),
    facialCues: sanitizeCues(analysis.facialCues),
    vocalCues: sanitizeCues(analysis.vocalCues),
    emotionScores: {
      joy: clampNum(analysis.emotionScores.joy, 0, 100),
      calm: clampNum(analysis.emotionScores.calm, 0, 100),
      curiosity: clampNum(analysis.emotionScores.curiosity, 0, 100),
      surprise: clampNum(analysis.emotionScores.surprise, 0, 100),
      sadness: clampNum(analysis.emotionScores.sadness, 0, 100),
      anger: clampNum(analysis.emotionScores.anger, 0, 100),
      anxiety: clampNum(analysis.emotionScores.anxiety, 0, 100),
      fatigue: clampNum(analysis.emotionScores.fatigue, 0, 100),
    },
    shareWithStaff: Boolean(shareWithStaff),
    needsFollowUp,
    reviewStatus: shareWithStaff && needsFollowUp ? 'pending' : 'none',
    staffNote: '',
    reviewedBy: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'moodEntries', id), payload);
    const now = new Date();
    return {
      ...payload,
      reviewStatus: payload.reviewStatus as ReviewStatus,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserMoodEntries(uid: string): Promise<MoodEntry[]> {
  const path = 'moodEntries';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapMoodEntry(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStaffMoodEntries(): Promise<MoodEntry[]> {
  const path = 'moodEntries';
  try {
    const q = query(
      collection(db, path),
      where('shareWithStaff', '==', true),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapMoodEntry(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminMoodEntries(): Promise<MoodEntry[]> {
  const path = 'moodEntries';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapMoodEntry(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateEntryConsent(
  entryId: string,
  shareWithStaff: boolean,
  needsFollowUp: boolean
): Promise<void> {
  const path = `moodEntries/${entryId}`;
  try {
    await updateDoc(doc(db, 'moodEntries', entryId), {
      shareWithStaff,
      needsFollowUp,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function staffReviewMoodEntry(
  actor: UserProfile,
  entryId: string,
  reviewStatus: ReviewStatus,
  staffNote: string,
  needsFollowUp: boolean,
  targetUserId: string
): Promise<void> {
  const entryPath = `moodEntries/${entryId}`;
  const logId = makeDocId('log');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'moodEntries', entryId), {
      reviewStatus,
      staffNote: clampText(staffNote, FIELD_LIMITS.staffNote),
      reviewedBy: actor.uid,
      needsFollowUp,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: clampText(actor.displayName, FIELD_LIMITS.displayName),
      targetUid: sanitizeId(targetUserId),
      action: 'entry_reviewed',
      detail: clampText(`Marked entry ${entryId} as ${reviewStatus}.`, FIELD_LIMITS.auditDetail),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, entryPath);
  }
}

export async function deleteMoodEntry(entryId: string): Promise<void> {
  const path = `moodEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'moodEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapUserProfile(d.data() as Record<string, unknown>, d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserRole(
  actor: UserProfile,
  targetUser: UserProfile,
  newRole: UserRole
): Promise<void> {
  const userPath = `users/${targetUser.uid}`;
  const logId = makeDocId('log');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUser.uid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: clampText(actor.displayName, FIELD_LIMITS.displayName),
      targetUid: targetUser.uid,
      action: 'role_updated',
      detail: clampText(
        `Updated ${targetUser.displayName} from ${targetUser.role} to ${newRole}.`,
        FIELD_LIMITS.auditDetail
      ),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function fetchAuditLogsAdmin(): Promise<AuditLog[]> {
  const path = 'auditLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        actorUid: String(data.actorUid || ''),
        actorName: String(data.actorName || 'User'),
        targetUid: String(data.targetUid || ''),
        action: (data.action as AuditLog['action']) || 'settings_updated',
        detail: String(data.detail || ''),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordReportExportAudit(
  actor: UserProfile,
  scopeLabel: string,
  count: number
): Promise<void> {
  const logId = makeDocId('log');
  const path = `auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: clampText(actor.displayName, FIELD_LIMITS.displayName),
      targetUid: actor.uid,
      action: 'report_exported',
      detail: clampText(`Exported ${count} mood entries (${scopeLabel}).`, FIELD_LIMITS.auditDetail),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createOrUpdateVoiceConversation(
  profile: UserProfile,
  existingConvId: string | null,
  language: string,
  userTurn: VoiceConversationTurn,
  assistantTurn: VoiceConversationTurn,
  turnCount: number,
  avgValence: number,
  shareWithStaff: boolean
): Promise<string> {
  const convId = existingConvId ? sanitizeId(existingConvId) : makeDocId('conv');
  const convRef = doc(db, 'voiceConversations', convId);
  const path = `voiceConversations/${convId}`;

  try {
    const batch = writeBatch(db);
    if (!existingConvId) {
      batch.set(convRef, {
        id: convId,
        userId: profile.uid,
        title: clampText(userTurn.transcript || `Voice check-in (${userTurn.detectedMood})`, 120),
        language: clampText(language || 'Auto-detect', FIELD_LIMITS.language),
        turnCount,
        latestMood: clampText(userTurn.detectedMood || 'Neutral', FIELD_LIMITS.primaryMood),
        avgValence: Math.max(-100, Math.min(100, Math.round(avgValence))),
        shareWithStaff: Boolean(shareWithStaff),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(convRef, {
        turnCount,
        latestMood: clampText(userTurn.detectedMood || 'Neutral', FIELD_LIMITS.primaryMood),
        avgValence: Math.max(-100, Math.min(100, Math.round(avgValence))),
        shareWithStaff: Boolean(shareWithStaff),
        updatedAt: serverTimestamp(),
      });
    }

    const userTurnId = sanitizeId(userTurn.id);
    const assistantTurnId = sanitizeId(assistantTurn.id);

    batch.set(doc(db, 'voiceConversations', convId, 'turns', userTurnId), {
      id: userTurnId,
      convId,
      userId: profile.uid,
      role: 'user',
      transcript: clampText(userTurn.transcript, FIELD_LIMITS.transcript),
      detectedMood: clampText(userTurn.detectedMood, FIELD_LIMITS.primaryMood),
      valence: Math.max(-100, Math.min(100, Math.round(userTurn.valence))),
      vocalTone: clampText(userTurn.vocalTone || '', FIELD_LIMITS.vocalTone),
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'voiceConversations', convId, 'turns', assistantTurnId), {
      id: assistantTurnId,
      convId,
      userId: profile.uid,
      role: 'assistant',
      transcript: clampText(assistantTurn.transcript, FIELD_LIMITS.transcript),
      detectedMood: clampText(assistantTurn.detectedMood || '', FIELD_LIMITS.primaryMood),
      valence: Math.max(-100, Math.min(100, Math.round(assistantTurn.valence))),
      vocalTone: clampText(assistantTurn.vocalTone || 'Warm supportive reply', FIELD_LIMITS.vocalTone),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserVoiceConversations(uid: string): Promise<VoiceConversationSession[]> {
  const path = 'voiceConversations';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        userId: String(data.userId || ''),
        title: String(data.title || 'Voice conversation'),
        language: String(data.language || 'Auto-detect'),
        turnCount: Number(data.turnCount || 0),
        latestMood: String(data.latestMood || 'Neutral'),
        avgValence: Number(data.avgValence || 0),
        shareWithStaff: Boolean(data.shareWithStaff),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
