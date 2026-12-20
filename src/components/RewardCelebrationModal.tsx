import { AnimatePresence, motion } from 'framer-motion';
import { Flame, X } from 'lucide-react';
import { RewardArtwork } from './RewardArtwork';
import type { PositivityReward } from '../lib/streakService';

interface RewardCelebrationModalProps {
  reward: PositivityReward | null;
  onClose: () => void;
  onChooseNextGoal: () => void;
}

const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  x: `${Math.round(Math.cos((i / 14) * Math.PI * 2) * (140 + (i % 3) * 35))}px`,
  y: `${Math.round(Math.sin((i / 14) * Math.PI * 2) * (120 + (i % 2) * 35))}px`,
  color: i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#FB923C' : '#F97316',
}));

export function RewardCelebrationModal({
  reward,
  onClose,
  onChooseNextGoal,
}: RewardCelebrationModalProps) {
  return (
    <AnimatePresence>
      {reward && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reward-modal-title"
        >
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
            {SPARKS.map((spark) => (
              <span
                key={spark.id}
                className="w-2.5 h-2.5 rounded-full animate-spark-burst"
                style={
                  {
                    position: 'absolute',
                    backgroundColor: spark.color,
                    '--burst-x': spark.x,
                    '--burst-y': spark.y,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto"
          >
            <div className="relative h-48">
              <RewardArtwork imageKey={reward.imageKey} className="w-full h-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close reward celebration"
                className="absolute top-3.5 right-3.5 p-2 rounded-full bg-black/45 hover:bg-black/65 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-4 left-6 right-6 text-white">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
                  <Flame className="w-3.5 h-3.5" />
                  Goal Completed · Streak #{reward.streakAchieved}
                </p>
                <h2 id="reward-modal-title" className="font-display text-2xl sm:text-3xl font-semibold mt-1 leading-tight">
                  {reward.title}
                </h2>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">{reward.affirmation}</p>

              <blockquote className="p-4 rounded-xl bg-amber-50 dark:bg-slate-800/80 border border-amber-200/70 dark:border-slate-700">
                <p className="text-sm italic text-slate-800 dark:text-slate-200 leading-relaxed">
                  &ldquo;{reward.quote}&rdquo;
                </p>
                <footer className="mt-1.5 text-xs text-orange-700 dark:text-amber-300">— {reward.quoteAuthor}</footer>
              </blockquote>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-1">2-Minute Ritual</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{reward.microAction}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-1">Gratitude Prompt</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{reward.gratitudePrompt}</p>
                </div>
              </div>

              <div className="pt-3 flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={onChooseNextGoal}
                  className="w-full sm:flex-1 py-2.5 text-sm font-medium bg-orange-600 hover:bg-orange-500 text-white rounded-xl transition-colors cursor-pointer"
                >
                  Set Next Streak Goal
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-xl transition-colors cursor-pointer"
                >
                  Keep in Vault
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
