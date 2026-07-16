import { useState, useEffect, useRef } from 'react';
import type { PlaybackState } from '@nimusic/player';

export function useInterpolatedProgress(state: PlaybackState, isDragging: boolean = false) {
  const [progress, setProgress] = useState(state.positionMs);
  const lastStatePos = useRef(state.positionMs);
  const lastTime = useRef(performance.now());
  const rafRef = useRef<number>(0);

  useEffect(() => {
    // Whenever the authoritative state position updates, reset our interpolation
    if (Math.abs(lastStatePos.current - state.positionMs) > 100 || !isDragging) {
      setProgress(state.positionMs);
      lastStatePos.current = state.positionMs;
      lastTime.current = performance.now();
    }
  }, [state.positionMs, isDragging]);

  useEffect(() => {
    if (state.status !== 'playing' || isDragging) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const animate = () => {
      const now = performance.now();
      const diff = now - lastTime.current;
      lastTime.current = now;

      setProgress(prev => Math.min(prev + diff, state.durationMs || prev + diff));
      rafRef.current = requestAnimationFrame(animate);
    };

    lastTime.current = performance.now();
    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [state.status, isDragging, state.durationMs]);

  return [progress, setProgress] as const;
}
