import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Mic,
  Square,
  RotateCcw,
  Loader2,
  X,
  Play,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { LanguageSearchBar } from './LanguageSearchBar';
import { MoodResultCard } from './MoodResultCard';
import type { AnalysisResult, MoodEntry } from '../lib/types';

interface MoodAnalyzerProps {
  selectedLanguage: string;
  onLanguageChange: (lang: string) => void;
  defaultShareWithStaff: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  onAnalysisSaved: (result: AnalysisResult, shareWithStaff: boolean) => Promise<MoodEntry | null>;
  onDeleteEntry?: (entryId: string) => Promise<void>;
  onOpenVoiceChat?: () => void;
}

export const MoodAnalyzer: React.FC<MoodAnalyzerProps> = ({
  selectedLanguage,
  onLanguageChange,
  defaultShareWithStaff,
  isSignedIn,
  onSignIn,
  onAnalysisSaved,
  onDeleteEntry,
  onOpenVoiceChat,
}) => {
  const [text, setText] = useState('');
  const [shareWithStaff, setShareWithStaff] = useState(defaultShareWithStaff);

  // Camera & image state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Voice clip recorder state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/webm');
  const [audioError, setAudioError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // Analysis state
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<AnalysisResult | null>(null);
  const [savedEntry, setSavedEntry] = useState<MoodEntry | null>(null);

  useEffect(() => {
    setShareWithStaff(defaultShareWithStaff);
  }, [defaultShareWithStaff]);

  useEffect(() => {
    return () => {
      stopCamera();
      stopRecordingCleanup();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const stopRecordingCleanup = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setImageDataUrl(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError('Camera access was denied or unavailable. You can upload a photo instead.');
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setImageDataUrl(dataUrl);
    setImageMimeType('image/jpeg');
    stopCamera();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setCameraError('Please upload a JPG, PNG, or WebP image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageMimeType(file.type);
        stopCamera();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const startVoiceRecording = async () => {
    setAudioError(null);
    setAudioDataUrl(null);
    setRecordSeconds(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosen = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = chosen ? new MediaRecorder(stream, { mimeType: chosen }) : new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blobMime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: blobMime });
        if (blob.size > 100) {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              setAudioDataUrl(reader.result);
              setAudioMimeType(blobMime.split(';')[0]);
            }
          };
          reader.readAsDataURL(blob);
        }
        setRecording(false);
      };

      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 59) {
            recorder.stop();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setAudioError('Microphone access was denied or unavailable. Try typing your mood instead.');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleStartAnalysis = async () => {
    if (!text.trim() && !imageDataUrl && !audioDataUrl) {
      setError('Enter a message, capture/upload a photo, or record a voice clip to begin analysis.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    setSavedEntry(null);

    try {
      const response = await fetch('/api/analyze-mood', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          language: selectedLanguage,
          imageBase64: imageDataUrl || undefined,
          imageMimeType: imageDataUrl ? imageMimeType : undefined,
          audioBase64: audioDataUrl || undefined,
          audioMimeType: audioDataUrl ? audioMimeType : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Mood analysis failed.');
      }
      const analysis = data as AnalysisResult;
      setLatestResult(analysis);
      const saved = await onAnalysisSaved(analysis, shareWithStaff);
      if (saved) {
        setSavedEntry(saved);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze mood right now.');
    } finally {
      setAnalyzing(false);
    }
  };

  const hasInput = Boolean(text.trim() || imageDataUrl || audioDataUrl);

  return (
    <div className="space-y-6">
      {/* Intro Banner with generated optical prism art */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Multimodal AI Mood Detection
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Combine written language in 40+ languages, live facial expressions, and vocal audio cues to detect emotional valence, energy, and actionable insights.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStartAnalysis}
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Start Analysis
                  </>
                )}
              </button>
              {onOpenVoiceChat && (
                <button
                  type="button"
                  onClick={onOpenVoiceChat}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mic className="w-4 h-4 text-rose-500" />
                  Voice Conversation
                </button>
              )}
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[160px] lg:min-h-0 overflow-hidden bg-slate-100 dark:bg-slate-950">
            <img
              src="/src/assets/images/mood_prism_visual_1797734922050.jpg"
              alt="Refracted light spectrum prisms representing emotional states"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover dark:hidden"
            />
            <img
              src="/src/assets/images/mood_prism_dark_1797734921792.jpg"
              alt="Luminous glass prisms refracting vibrant color bands in dark mode"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover hidden dark:block"
            />
          </div>
        </div>
      </div>

      {/* Dedicated Language Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <LanguageSearchBar
          label="Language Search"
          value={selectedLanguage}
          onChange={onLanguageChange}
        />
      </div>

      {/* 2-Column Multimodal Input Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Column 1: Language Text + Audio Clip */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Language &amp; Text Input
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Write how you feel in any language
              </p>
            </div>
            {text && (
              <button
                type="button"
                onClick={() => setText('')}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={4000}
            rows={5}
            placeholder="Share a thought, journal note, or message in English, Spanish, Hindi, Kannada, Japanese, or any language..."
            className="w-full flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />

          <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 tabular-nums -mt-3">
            <span>Supports idioms, sarcasm, and multilingual phrasing</span>
            <span>{text.length}/4000</span>
          </div>

          {/* Quick Audio Clip Recorder */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Voice Tone Clip (Optional)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Capture up to 60s of speech for vocal emotion detection
                </p>
              </div>
              {!recording ? (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  {audioDataUrl ? 'Re-record' : 'Record'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Stop · {recordSeconds}s
                </button>
              )}
            </div>

            {recording && (
              <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 font-medium tabular-nums">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                Recording live audio... {recordSeconds}s / 60s
              </div>
            )}

            {audioError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{audioError}</p>
            )}

            {audioDataUrl && !recording && (
              <div className="flex items-center gap-2.5">
                <audio controls src={audioDataUrl} className="w-full h-9" />
                <button
                  type="button"
                  onClick={() => setAudioDataUrl(null)}
                  aria-label="Remove audio clip"
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Column 2: Facial Expression Capture */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Facial Expression Input
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use webcam capture or upload a clear portrait
              </p>
            </div>
            {imageDataUrl && (
              <button
                type="button"
                onClick={() => setImageDataUrl(null)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
              >
                Remove
              </button>
            )}
          </div>

          <div className="relative flex-1 min-h-[240px] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center">
            {cameraActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : imageDataUrl ? (
              <img
                src={imageDataUrl}
                alt="Captured facial expression snapshot"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center p-6 space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No photo attached
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Photos are sent only for analysis and are never stored in the database.
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{cameraError}</p>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageUpload}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                {imageDataUrl ? 'Retake with Camera' : 'Open Camera'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Capture Snapshot
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload Photo
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={shareWithStaff}
            onChange={(e) => setShareWithStaff(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Allow Staff &amp; Admin review if support follow-up is helpful</span>
        </label>

        <button
          type="button"
          onClick={handleStartAnalysis}
          disabled={analyzing || !hasInput}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {analyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Running AI Analysis...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Start Analysis
            </>
          )}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {latestResult && (
        <MoodResultCard
          result={latestResult}
          saved={Boolean(savedEntry && !savedEntry.localOnly)}
          isSignedIn={isSignedIn}
          shareWithStaff={shareWithStaff}
          onSignInToSave={onSignIn}
          onDelete={
            savedEntry && !savedEntry.localOnly && onDeleteEntry
              ? async () => {
                  await onDeleteEntry(savedEntry.id);
                  setSavedEntry(null);
                  setLatestResult(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
