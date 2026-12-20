import React from 'react';
import {
  EMOTION_KEYS,
  MOOD_CATEGORY_META,
  type AnalysisResult,
} from '../lib/types';
import { BookmarkCheck, LogIn, Trash2, Share2 } from 'lucide-react';

interface MoodResultCardProps {
  result: AnalysisResult;
  saved?: boolean;
  isSignedIn?: boolean;
  shareWithStaff?: boolean;
  onToggleShare?: () => void;
  onSignInToSave?: () => void;
  onDelete?: () => void;
}

export const MoodResultCard: React.FC<MoodResultCardProps> = ({
  result,
  saved,
  isSignedIn,
  shareWithStaff,
  onToggleShare,
  onSignInToSave,
  onDelete,
}) => {
  const catMeta = MOOD_CATEGORY_META[result.moodCategory];
  const valenceDisplay = result.valence >= 0 ? `+${result.valence}` : String(result.valence);

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">
            {result.modality} analysis · {result.detectedLanguage} · {catMeta.label}
          </p>
          <div className="flex flex-wrap items-baseline gap-3">
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {result.primaryMood}
            </h3>
            <span
              className={`text-sm font-semibold tabular-nums ${catMeta.textClass}`}
            >
              Valence {valenceDisplay}
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed pt-1">
            {result.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 pr-1">
              <BookmarkCheck className="w-4 h-4" />
              Saved
            </span>
          )}
          {!isSignedIn && onSignInToSave && (
            <button
              type="button"
              onClick={onSignInToSave}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in to Save
            </button>
          )}
          {onToggleShare && (
            <button
              type="button"
              onClick={onToggleShare}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                shareWithStaff
                  ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              {shareWithStaff ? 'Shared with Staff' : 'Share with Staff'}
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete entry"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Numeric KPI strip separated by hairline borders */}
      <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200/80 dark:border-slate-800">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Valence</div>
          <div
            className="text-xl font-bold font-mono tabular-nums mt-0.5"
            style={{ color: catMeta.color }}
          >
            {valenceDisplay}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500">−100 to +100</div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Energy / Arousal</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
            {result.arousal}%
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500">Activation level</div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Confidence</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
            {result.confidence}%
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500">Signal clarity</div>
        </div>
      </div>

      {/* Emotion Spectrum */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            Emotion Spectrum
          </h4>
          <div className="space-y-2.5">
            {EMOTION_KEYS.map(({ key, label, color }) => {
              const score = Math.max(0, Math.min(100, Math.round(result.emotionScores[key] ?? 0)));
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{label}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {score}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${score}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Observable Cues & Recommendation */}
        <div className="space-y-4">
          {result.linguisticCues.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
                Language Cues
              </h4>
              <ul className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {result.linguisticCues.map((cue, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-indigo-500 font-bold leading-5" aria-hidden="true">·</span>
                    <span>{cue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.facialCues.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
                Facial Expression Cues
              </h4>
              <ul className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {result.facialCues.map((cue, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold leading-5" aria-hidden="true">·</span>
                    <span>{cue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.vocalCues.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
                Vocal Prosody Cues
              </h4>
              <ul className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {result.vocalCues.map((cue, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-500 font-bold leading-5" aria-hidden="true">·</span>
                    <span>{cue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.recommendation && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Suggested Next Step
              </h4>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {result.recommendation}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
