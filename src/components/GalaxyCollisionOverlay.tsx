import { useEffect, useState } from 'react';
import { X, UserPlus, Heart, Star } from 'lucide-react';
import { BridgeFriendNode, GalaxyGraphData } from '../types/galaxy';

interface GalaxyCollisionOverlayProps {
  isVisible: boolean;
  onComplete: () => void;
  incomingData?: {
    sender: string;
    mode: 'collide' | 'claim';
    friendCount?: number;
    mutualConnections?: string[];
    memory?: string;
  };
  mergedData?: {
    mergedGalaxy: GalaxyGraphData;
    bridgeStars: BridgeFriendNode[];
  };
}

export function GalaxyCollisionOverlay({
  isVisible,
  onComplete,
  incomingData,
  mergedData,
}: GalaxyCollisionOverlayProps) {
  const [phase, setPhase] = useState<('receiving' | 'merging' | 'complete')>('receiving');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isVisible) return;

    const timers: ReturnType<typeof setTimeout>[] = [];

    // Phase 1: Receiving (2 seconds)
    timers.push(setTimeout(() => {
      setPhase('merging');
      setProgress(0);
    }, 2000));

    // Phase 2: Merging animation (4 seconds)
    timers.push(setTimeout(() => {
      setProgress(100);
      setPhase('complete');
    }, 6000));

    // Phase 3: Complete (show final result)
    timers.push(setTimeout(() => {
      onComplete();
    }, 4000));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [isVisible, onComplete]);

  if (!isVisible) return null;

  const getPhaseText = () => {
    switch (phase) {
      case 'receiving':
        return 'Receiving incoming transmission...';
      case 'merging':
        return 'Animating galaxy collision...';
      case 'complete':
        return 'Galaxies merged successfully!';
      default:
        return '';
    }
  };

  const getBridgeCount = () => {
    if (!mergedData?.bridgeStars) return 0;
    return mergedData.bridgeStars.length;
  };

  const bridgeCount = getBridgeCount();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      <div className="pointer-events-auto relative w-full max-w-md rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-white/15 p-6">
        <button
          onClick={onComplete}
          className="absolute top-3 right-3 text-slate-400 hover:text-white transition"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center space-y-6">
          <div className="space-y-3">
            <h3 className="text-xl font-bold text-white">{getPhaseText()}</h3>

            <div className="text-slate-400 text-sm">
              {incomingData?.sender} sent you an invite!
            </div>
          </div>

          <div className="space-y-4">
            {/* Progress indicator */}
            <div className="bg-white/5 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="text-center">
              <div className="text-3xl font-bold text-white mb-1">
                {phase === 'complete' ? bridgeCount : '2'}
              </div>
              <div className="text-xs text-slate-400 uppercase tracking-wider">
                {phase === 'complete' ? 'Bridge Stars' : 'Mutual Connections'}
              </div>
            </div>

            {/* Bridge stars visualization */}
            {phase === 'complete' && bridgeCount > 0 && (
              <div className="bg-white/5 rounded-xl p-4">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <Star className="h-5 w-5 text-yellow-400" />
                  <span className="text-sm font-medium text-white">Bridge Stars Forming</span>
                </div>
                <p className="text-xs text-slate-400">
                  {bridgeCount} mutual friend constellation{""}
                  {bridgeCount !== 1 ? 's' : ''} bridged
                </p>
              </div>
            )}
          </div>

          {/* Action buttons for claim mode */}
          {(phase === 'complete' || mergedData?.bridgeStars) && (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={onComplete}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-blue-500 to-purple-600 text-white font-medium hover:brightness-110 transition"
              >
                <UserPlus className="h-4 w-4" />
                <span>View Merged Galaxy</span>
              </button>
              <button
                onClick={onComplete}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 transition text-slate-200"
              >
                <Heart className="h-4 w-4" />
                <span>Share Collision</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}