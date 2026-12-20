import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Volume2,
  VolumeX,
  Send,
  Loader2,
  RotateCcw,
  AlertCircle,
  Play,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { LanguageSearchBar } from './LanguageSearchBar';
import {
  MOOD_CATEGORY_META,
  type AnalysisResult,
  type EmotionScores,
  type MoodCategory,
  type VoiceConversationTurn,
} from '../lib/types';

interface VoiceConversationPanelProps {
  selectedLanguage: string;
  onLanguageChange: (lang: string) => void;
  shareWithStaff: boolean;
  onTurnComplete: (
    userTurn: VoiceConversationTurn,
    assistantTurn: VoiceConversationTurn,
    moodEntry: AnalysisResult,
    existingConvId: string | null,
    totalTurns: number,
    avgValence: number
  ) => Promise<string | null>;
}

const VOICES: Array<{ id: 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir'; label: string }> = [
  { id: 'Kore', label: 'Kore · Warm' },
  { id: 'Zephyr', label: 'Zephyr · Gentle' },
  { id: 'Puck', label: 'Puck · Bright' },
  { id: 'Charon', label: 'Charon · Calm' },
  { id: 'Fenrir', label: 'Fenrir · Deep' },
];

export const VoiceConversationPanel: React.FC<VoiceConversationPanelProps> = ({
  selectedLanguage,
  onLanguageChange,
  shareWithStaff,
  onTurnComplete,
}) => {
  const [turns, setTurns] = useState<VoiceConversationTurn[]>([]);
  const [convId, setConvId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [voiceReplies, setVoiceReplies] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState<'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir'>('Kore');
  const [error, setError] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [playingTurnId, setPlayingTurnId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, processing]);

  useEffect(() => {
    return () => {
      cleanupAudioResources();
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
      }
    };
  }, []);

  const cleanupAudioResources = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setAudioLevel(0);
  };

  const playAudioUrl = (url: string, turnId: string) => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    const audio = new Audio(url);
    activeAudioRef.current = audio;
    setPlayingTurnId(turnId);
    audio.onended = () => setPlayingTurnId(null);
    audio.onerror = () => setPlayingTurnId(null);
    audio.play().catch(() => setPlayingTurnId(null));
  };

  const sendConversationTurn = async (opts: {
    audioBase64?: string;
    audioMimeType?: string;
    text?: string;
  }) => {
    setError(null);
    setTtsNotice(null);
    setProcessing(true);

    try {
      const historyPayload = turns.slice(-10).map((t) => ({
        role: t.role,
        text: t.transcript,
        mood: t.detectedMood || undefined,
      }));

      const res = await fetch('/api/voice-conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...opts,
          language: selectedLanguage,
          conversationHistory: historyPayload,
          wantAudioReply: voiceReplies,
          voiceName: selectedVoice,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice conversation request failed.');
      }

      const now = new Date();
      const moodCat = (['positive', 'neutral', 'challenging', 'stressed'].includes(data.moodCategory)
        ? data.moodCategory
        : 'neutral') as MoodCategory;

      const userTurn: VoiceConversationTurn = {
        id: `u_${Date.now()}`,
        role: 'user',
        transcript: data.userTranscript || opts.text || 'Spoken check-in',
        detectedMood: data.primaryMood || 'Neutral',
        moodCategory: moodCat,
        valence: Number(data.valence ?? 0),
        arousal: Number(data.arousal ?? 50),
        confidence: Number(data.confidence ?? 75),
        vocalTone: data.vocalTone || '',
        vocalCues: Array.isArray(data.vocalCues) ? data.vocalCues : [],
        linguisticCues: Array.isArray(data.linguisticCues) ? data.linguisticCues : [],
        recommendation: data.recommendation || '',
        emotionScores: data.emotionScores as EmotionScores,
        detectedLanguage: data.detectedLanguage || selectedLanguage,
        createdAt: now,
      };

      const assistantAudioUrl = data.assistantAudioBase64
        ? `data:${data.assistantAudioMimeType || 'audio/wav'};base64,${data.assistantAudioBase64}`
        : undefined;

      const assistantTurn: VoiceConversationTurn = {
        id: `a_${Date.now() + 1}`,
        role: 'assistant',
        transcript: data.assistantReply || 'I hear you. Tell me more about how that felt.',
        detectedMood: data.primaryMood || 'Neutral',
        valence: Number(data.valence ?? 0),
        vocalTone: 'Supportive AI voice reply',
        audioDataUrl: assistantAudioUrl,
        createdAt: new Date(now.getTime() + 10),
      };

      if (data.ttsNotice) {
        setTtsNotice(data.ttsNotice);
      }

      const nextTurns = [...turns, userTurn, assistantTurn];
      setTurns(nextTurns);
      setTextDraft('');

      if (assistantAudioUrl && voiceReplies) {
        playAudioUrl(assistantAudioUrl, assistantTurn.id);
      }

      const userTurns = nextTurns.filter((t) => t.role === 'user');
      const avgValence =
        userTurns.reduce((sum, t) => sum + t.valence, 0) / Math.max(1, userTurns.length);

      const moodResult: AnalysisResult = {
        modality: 'voice',
        language: selectedLanguage,
        detectedLanguage: userTurn.detectedLanguage || selectedLanguage,
        primaryMood: userTurn.detectedMood,
        moodCategory: moodCat,
        confidence: userTurn.confidence ?? 75,
        valence: userTurn.valence,
        arousal: userTurn.arousal ?? 50,
        summary: `Voice conversation detected ${userTurn.detectedMood} (${userTurn.vocalTone}).`,
        excerpt: userTurn.transcript.slice(0, 240),
        linguisticCues: userTurn.linguisticCues || [],
        facialCues: [],
        vocalCues: userTurn.vocalCues || [],
        recommendation: userTurn.recommendation || '',
        emotionScores: userTurn.emotionScores || {
          joy: 0,
          calm: 0,
          curiosity: 0,
          surprise: 0,
          sadness: 0,
          anger: 0,
          anxiety: 0,
          fatigue: 0,
        },
      };

      const savedId = await onTurnComplete(
        userTurn,
        assistantTurn,
        moodResult,
        convId,
        nextTurns.length,
        avgValence
      );
      if (savedId) setConvId(savedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process voice turn.');
    } finally {
      setProcessing(false);
    }
  };

  const startRecording = async () => {
    setError(null);
    setRecordSeconds(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Live audio level meter using Web Audio API
      const AudioContextCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextCtor) {
        const ctx = new AudioContextCtor();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          setAudioLevel(Math.min(100, Math.round((avg / 140) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      const preferred = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosen = preferred.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = chosen ? new MediaRecorder(stream, { mimeType: chosen }) : new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const mime = (recorder.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(audioChunksRef.current, { type: mime });
        cleanupAudioResources();
        setRecording(false);
        if (blob.size > 150) {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              sendConversationTurn({ audioBase64: reader.result, audioMimeType: mime });
            }
          };
          reader.readAsDataURL(blob);
        } else {
          setError('Recording was too short. Hold or speak for at least 1–2 seconds.');
        }
      };

      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 59) {
            recorder.stop();
            return 60;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setError('Microphone permission is required for voice conversations. You can also type below.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const resetSession = () => {
    if (activeAudioRef.current) activeAudioRef.current.pause();
    setTurns([]);
    setConvId(null);
    setError(null);
    setTtsNotice(null);
  };

  const userTurns = turns.filter((t) => t.role === 'user');
  const arcData = userTurns.map((t, i) => ({
    turn: `Turn ${i + 1}`,
    valence: t.valence,
    mood: t.detectedMood,
  }));

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Voice Mood Conversations
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Speak naturally in any language. The AI listens to vocal tone, cadence, and words to detect your mood and reply aloud.
            </p>
          </div>
          {turns.length > 0 && (
            <button
              type="button"
              onClick={resetSession}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Session
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <LanguageSearchBar
              label="Conversation Language"
              value={selectedLanguage}
              onChange={onLanguageChange}
              compact
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              AI Voice Persona
            </label>
            <select
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value as typeof selectedVoice)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="button"
              onClick={() => setVoiceReplies((v) => !v)}
              className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                voiceReplies
                  ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              {voiceReplies ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {voiceReplies ? 'Audio Replies On' : 'Text Replies Only'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Conversation Thread + Session Mood Arc */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Thread & Recorder */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col min-h-[460px] max-h-[680px]">
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {turns.length === 0 && !processing && (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                  <Mic className="w-7 h-7" />
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Start speaking when you are ready
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">
                  Click &ldquo;Speak Turn&rdquo; below to record your voice. Each turn detects your mood from tone and language and logs it to your analytics trends.
                </p>
              </div>
            )}

            {turns.map((turn) => {
              const isUser = turn.role === 'user';
              const meta = turn.moodCategory
                ? MOOD_CATEGORY_META[turn.moodCategory]
                : MOOD_CATEGORY_META.neutral;

              return (
                <div
                  key={turn.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {isUser ? 'You' : 'Mood Companion'}
                    </span>
                    {isUser && turn.detectedMood && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${meta.textClass}`}>
                          {turn.detectedMood} ({turn.valence >= 0 ? `+${turn.valence}` : turn.valence})
                        </span>
                      </>
                    )}
                  </div>

                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <p>{turn.transcript}</p>
                    {isUser && turn.vocalTone && (
                      <p className="text-xs text-indigo-100 mt-2 pt-2 border-t border-white/15">
                        Vocal tone: {turn.vocalTone}
                      </p>
                    )}
                    {!isUser && turn.audioDataUrl && (
                      <button
                        type="button"
                        onClick={() => playAudioUrl(turn.audioDataUrl!, turn.id)}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        {playingTurnId === turn.id ? 'Playing...' : 'Replay Voice Reply'}
                      </button>
                    )}
                  </div>

                  {isUser && ((turn.vocalCues?.length ?? 0) > 0 || (turn.linguisticCues?.length ?? 0) > 0) && (
                    <div className="max-w-[88%] text-xs text-slate-500 dark:text-slate-400 flex flex-wrap justify-end gap-x-2 gap-y-0.5 pr-1">
                      {[...(turn.vocalCues || []), ...(turn.linguisticCues || [])].slice(0, 4).map((cue, idx) => (
                        <span key={idx}>{idx > 0 ? `· ${cue}` : cue}</span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {processing && (
              <div className="flex items-center gap-2.5 text-sm text-indigo-600 dark:text-indigo-400 font-medium">
                <Loader2 className="w-4 h-4 animate-spin" />
                Listening for vocal mood cues and preparing reply...
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {error && (
            <div className="mx-5 mb-3 flex items-start gap-2.5 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {ttsNotice && (
            <div className="mx-5 mb-3 text-xs text-amber-600 dark:text-amber-400">
              {ttsNotice}
            </div>
          )}

          {/* Live Voice Controls + Text Fallback */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            {recording && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-rose-600 dark:text-rose-400 tabular-nums">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    Listening... {recordSeconds}s / 60s
                  </span>
                  <span>Level {audioLevel}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all duration-75"
                    style={{ width: `${Math.max(4, audioLevel)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {!recording ? (
                <button
                  type="button"
                  disabled={processing}
                  onClick={startRecording}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  Speak Turn
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Send Audio ({recordSeconds}s)
                </button>
              )}

              <div className="flex-1 flex items-center gap-2">
                <input
                  type="text"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && textDraft.trim() && !processing && !recording) {
                      sendConversationTurn({ text: textDraft.trim() });
                    }
                  }}
                  placeholder="Or type a message in this conversation..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={processing || recording || !textDraft.trim()}
                  onClick={() => sendConversationTurn({ text: textDraft.trim() })}
                  aria-label="Send message"
                  className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white transition-colors shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Session Mood Arc */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Session Mood Arc
            </h2>
            {arcData.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Complete a voice turn to plot your emotional valence shift across this conversation.
              </p>
            ) : (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={arcData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <XAxis
                      dataKey="turn"
                      tick={{ fontSize: 11, fill: '#94A3B8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[-100, 100]}
                      tick={{ fontSize: 11, fill: '#94A3B8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine y={0} stroke="#64748B" strokeDasharray="3 3" strokeOpacity={0.4} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="valence"
                      stroke="#F43F5E"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#F43F5E' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {userTurns.length > 0 && (() => {
              const latest = userTurns[userTurns.length - 1];
              const meta = latest.moodCategory
                ? MOOD_CATEGORY_META[latest.moodCategory]
                : MOOD_CATEGORY_META.neutral;
              return (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Latest Detected Mood</div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xl font-bold text-slate-900 dark:text-white">
                      {latest.detectedMood}
                    </span>
                    <span className={`text-sm font-mono font-semibold tabular-nums ${meta.textClass}`}>
                      {latest.valence >= 0 ? `+${latest.valence}` : latest.valence}
                    </span>
                  </div>
                  {latest.recommendation && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                      {latest.recommendation}
                    </p>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
};
