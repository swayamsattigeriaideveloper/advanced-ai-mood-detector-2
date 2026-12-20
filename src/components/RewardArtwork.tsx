import { useState } from 'react';
import { Flame } from 'lucide-react';
import { REWARD_IMAGES, type RewardImageKey } from '../lib/streakService';

interface RewardArtworkProps {
  imageKey: RewardImageKey;
  className?: string;
}

export function RewardArtwork({ imageKey, className = '' }: RewardArtworkProps) {
  const [failed, setFailed] = useState(false);
  const meta = REWARD_IMAGES[imageKey] ?? REWARD_IMAGES.sunrise;

  if (failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${meta.gradient} flex items-center justify-center ${className}`}
      >
        <Flame className="w-8 h-8 text-orange-600/70" />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${meta.gradient} ${className}`}>
      <img
        src={meta.src}
        alt={meta.alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
