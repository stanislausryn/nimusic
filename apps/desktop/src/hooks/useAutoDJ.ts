import { useEffect, useState, useRef } from 'react';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import { api } from '../api/client';

export function useAutoDJ(player: HTML5PlayerEngine, state: PlaybackState) {
  const [isAutoDJEnabled, setIsAutoDJEnabled] = useState(() => {
    const saved = localStorage.getItem('nimusic_autodj');
    return saved === 'true';
  });

  // Use refs instead of state for fetch tracking to avoid re-render loops
  const fetchingRef = useRef(false);
  // Track "queueIndex-queueLength" to prevent fetching twice for the same queue state
  const lastFetchKeyRef = useRef('');

  const toggleAutoDJ = () => {
    const newValue = !isAutoDJEnabled;
    setIsAutoDJEnabled(newValue);
    localStorage.setItem('nimusic_autodj', newValue.toString());
    // Reset fetch key so Auto DJ can trigger immediately if turned on
    if (newValue) {
      lastFetchKeyRef.current = '';
    }
  };

  useEffect(() => {
    // Guard: Auto DJ off, no queue, or already fetching
    if (!isAutoDJEnabled || state.queueLength === 0 || state.queueIndex < 0) return;
    if (fetchingRef.current) return;

    // Read settings from localStorage
    const timingSetting = parseInt(localStorage.getItem('nimusic_autodj_timing') || '2', 10);
    const countSetting = parseInt(localStorage.getItem('nimusic_autodj_count') || '10', 10);
    const typeSetting = (localStorage.getItem('nimusic_autodj_type') || 'songs').toLowerCase();
    const modeSetting = (localStorage.getItem('nimusic_autodj_mode') || 'random').toLowerCase();

    // How many tracks remain after the current one?
    const remainingTracks = state.queueLength - state.queueIndex - 1;

    // Only trigger when remaining tracks is at or below the timing threshold
    if (remainingTracks > timingSetting) return;

    // Deduplicate: don't fetch again for the exact same queue position + length
    const fetchKey = `${state.queueIndex}:${state.queueLength}`;
    if (fetchKey === lastFetchKeyRef.current) return;

    // Lock
    fetchingRef.current = true;
    lastFetchKeyRef.current = fetchKey;

    const fetchMoreTracks = async () => {
      try {
        // Exclude every track currently in the queue
        const currentQueueIds = player.getQueue().map(t => t.id).join(',');

        let apiUrl = `/home/autodj?limit=${countSetting}&exclude=${currentQueueIds}&type=${typeSetting}&mode=${modeSetting}`;

        if (modeSetting === 'similar' && state.currentTrack) {
          apiUrl += `&trackId=${state.currentTrack.id}`;
        }

        const res = await api.client.get(apiUrl);
        if (res.data && res.data.length > 0) {
          player.addToQueue(res.data);
          // Update the fetch key to the NEW queue state so we don't re-trigger
          lastFetchKeyRef.current = `${state.queueIndex}:${player.getQueue().length}`;
        }
      } catch (error) {
        console.error('Auto DJ failed to fetch tracks:', error);
        // On error, clear the fetch key so it can retry on the next queue change
        lastFetchKeyRef.current = '';
      } finally {
        fetchingRef.current = false;
      }
    };

    fetchMoreTracks();
  }, [isAutoDJEnabled, state.queueIndex, state.queueLength, player, state.currentTrack]);

  return { isAutoDJEnabled, toggleAutoDJ };
}
