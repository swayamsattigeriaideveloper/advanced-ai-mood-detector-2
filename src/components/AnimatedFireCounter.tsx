import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getFlameTier } from '../lib/streakService';

interface AnimatedFireCounterProps {
  streakCount: number;
  burstKey: number;
  activeGoalTitle?: string;
  activeGoalTarget?: number | null;
  onAnalyzeClick: () => void;
}

const AMBIENT_EMBERS = [
  { id: 1, left: '26%', delay: '0s', duration: '3.1s', drift: '-14px', size: 4 },
  { id: 2, left: '38%', delay: '0.8s', duration: '2.7s', drift: '10px', size: 3 },
  { id: 3, left: '50%', delay: '0.3s', duration: '3.4s', drift: '-6px', size: 5 },
  { id: 4, left: '61%', delay: '1.2s', duration: '2.9s', drift: '16px', size: 3.5 },
  { id: 5, left: '72%', delay: '1.7s', duration: '3.2s', drift: '-12px', size: 4 },
  { id: 6, left: '44%', delay: '2.1s', duration: '2.6s', drift: '12px', size: 3 },
  { id: 7, left: '56%', delay: '1.4s', duration: '3.5s', drift: '-18px', size: 4.5 },
];

const BURST_PARTICLES = Array.from({ length: 16 }, (_, idx) => {
  const angle = (idx / 16) * Math.PI * 2;
  const distance = 68 + (idx % 3) * 26;
  return {
    id: idx,
    x: `${Math.round(Math.cos(angle) * distance)}px`,
    y: `${Math.round(Math.sin(angle) * distance - 18)}px`,
    color: idx % 3 === 0 ? '#FEF08A' : idx % 2 === 0 ? '#FB923C' : '#EF4444',
    size: idx % 2 === 0 ? 6 : 4,
  };
});

export function AnimatedFireCounter({
  streakCount,
  burstKey,
  activeGoalTitle,
  activeGoalTarget,
  onAnalyzeClick,
}: AnimatedFireCounterProps) {
  const tier = getFlameTier(streakCount);
  const [showBurst, setShowBurst] = useState(false);

  useEffect(() => {
    if (burstKey === 0) return;
    setShowBurst(true);
    const timer = window.setTimeout(() => setShowBurst(false), 950);
    return () => window.clearTimeout(timer);
  }, [burstKey]);

  const progress =
    activeGoalTarget && activeGoalTarget > 0
      ? Math.min(100, Math.round((streakCount / activeGoalTarget) * 100))
      : null;

  const remaining =
    activeGoalTarget && activeGoalTarget > 0 ? Math.max(0, activeGoalTarget - streakCount) : null;

  return (
    <section
      aria-label="Animated Fire Streak Counter"
      className="relative overflow-hidden rounded-2xl bg-[#161412] text-[#FAF8F5] border border-slate-800 p-6 sm:p-8 flex flex-col justify-between min-h-[310px] h-full"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full blur-3xl animate-hearth-pulse"
        style={{ background: `radial-gradient(circle, ${tier.glowColor} 0%, transparent 68%)` }}
      />

      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-stone-300 tracking-wide">
          <span>Fire Streak</span>
          <span aria-hidden="true">/</span>
          <span className="text-white font-medium">{tier.name}</span>
        </div>
        <span className="text-xs font-mono text-stone-400 tabular-nums whitespace-nowrap">
          1 analysis = +1 streak
        </span>
      </div>

      <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6 sm:gap-10 my-5">
        <div className="relative w-36 h-40 shrink-0 flex items-center justify-center">
          {streakCount > 0 &&
            AMBIENT_EMBERS.map((ember) => (
              <span
                key={ember.id}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 rounded-full animate-ember-rise"
                style={
                  {
                    left: ember.left,
                    width: `${ember.size}px`,
                    height: `${ember.size}px`,
                    backgroundColor: ember.id % 2 === 0 ? '#FEF08A' : '#FB923C',
                    '--ember-duration': ember.duration,
                    '--ember-delay': ember.delay,
                    '--ember-drift': ember.drift,
                  } as React.CSSProperties
                }
              />
            ))}

          {showBurst &&
            BURST_PARTICLES.map((particle) => (
              <span
                key={`${burstKey}-${particle.id}`}
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 rounded-full animate-spark-burst"
                style={
                  {
                    width: `${particle.size}px`,
                    height: `${particle.size}px`,
                    backgroundColor: particle.color,
                    '--burst-x': particle.x,
                    '--burst-y': particle.y,
                  } as React.CSSProperties
                }
              />
            ))}

          <AnimatePresence>
            {showBurst && (
              <motion.div
                key={`ring-${burstKey}`}
                initial={{ scale: 0.4, opacity: 0.9 }}
                animate={{ scale: 2.1, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute w-24 h-24 rounded-full border-2 border-amber-300"
              />
            )}
          </AnimatePresence>

          <motion.div
            animate={{ scale: showBurst ? tier.scale * 1.18 : tier.scale }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="relative flex items-center justify-center"
          >
            <svg
              width="124"
              height="148"
              viewBox="0 0 124 148"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="overflow-visible drop-shadow-[0_12px_32px_rgba(249,115,22,0.4)]"
            >
              <defs>
                <linearGradient id="emberOuter" x1="62" y1="8" x2="62" y2="140" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor={tier.midColor} />
                  <stop offset="100%" stopColor={tier.outerColor} />
                </linearGradient>
                <linearGradient id="emberMid" x1="62" y1="36" x2="62" y2="136" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor={tier.coreColor} />
                  <stop offset="100%" stopColor={tier.midColor} />
                </linearGradient>
                <linearGradient id="emberCore" x1="62" y1="74" x2="62" y2="134" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor={tier.coreColor} />
                </linearGradient>
              </defs>

              <ellipse cx="62" cy="132" rx="38" ry="8" fill={tier.outerColor} opacity={streakCount > 0 ? 0.35 : 0.16} />
              <path
                className={streakCount > 0 ? 'animate-flame-outer' : ''}
                d="M62 8C65 28 84 42 93 64C102 86 96 116 78 128C70 133 54 133 46 128C28 116 22 86 31 64C37 49 46 42 47 28C51 37 56 42 58 46C55 31 57 18 62 8Z"
                fill="url(#emberOuter)"
              />
              <path
                className={streakCount > 0 ? 'animate-flame-mid' : ''}
                d="M62 38C66 53 80 65 83 84C86 104 77 122 62 126C47 122 38 104 41 84C44 68 54 58 55 46C58 53 61 55 62 38Z"
                fill="url(#emberMid)"
              />
              <path
                className={streakCount > 0 ? 'animate-flame-core' : ''}
                d="M62 74C67 84 73 95 72 108C71 118 67 124 62 124C57 124 53 118 52 108C51 95 57 84 62 74Z"
                fill="url(#emberCore)"
              />
            </svg>
          </motion.div>
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <div className="flex items-baseline justify-center sm:justify-start gap-3">
            <AnimatePresence mode="popLayout">
              <motion.span
                key={streakCount}
                initial={{ y: 18, opacity: 0, scale: 0.9 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: -18, opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-6xl sm:text-7xl font-bold tracking-tight tabular-nums text-white leading-none"
              >
                {streakCount}
              </motion.span>
            </AnimatePresence>
            <span className="text-lg font-medium text-stone-300">
              {streakCount === 1 ? 'analysis' : 'analyses'}
            </span>
          </div>

          <p className="mt-3 text-sm text-stone-400 leading-relaxed max-w-md">{tier.description}</p>

          <div className="mt-5 flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <button
              type="button"
              onClick={onAnalyzeClick}
              className="px-5 py-2.5 text-sm font-medium bg-orange-600 hover:bg-orange-500 text-white rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run Mood Analysis (+1)
            </button>
          </div>
        </div>
      </div>

      <div className="relative z-10 pt-4 border-t border-white/10">
        {progress !== null && activeGoalTarget ? (
          <div>
            <div className="flex items-center justify-between gap-4 text-xs mb-2">
              <span className="text-stone-300 truncate">
                Active goal: <span className="text-white font-medium">{activeGoalTitle}</span>
              </span>
              <span className="font-mono text-amber-300 tabular-nums whitespace-nowrap">
                {streakCount}/{activeGoalTarget} ({progress}%)
              </span>
            </div>
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-orange-600 via-orange-400 to-yellow-300"
              />
            </div>
            <p className="mt-2 text-xs text-stone-400">
              {remaining === 0
                ? 'Goal achieved — positivity reward unlocked.'
                : `${remaining} more ${remaining === 1 ? 'analysis' : 'analyses'} to unlock your positivity reward.`}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 text-xs text-stone-400">
            <span>No active streak goal selected yet.</span>
            <span className="text-stone-200">Pick a target below to earn positivity rewards.</span>
          </div>
        )}
      </div>
    </section>
  );
}
