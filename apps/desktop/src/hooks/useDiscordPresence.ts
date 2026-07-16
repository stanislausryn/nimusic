import { useEffect, useRef } from 'react';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import { useSettings } from './useSettings';

let updateDebounceTimeout: any = null;

export const useDiscordPresence = (player: HTML5PlayerEngine, state: PlaybackState) => {
  const { settings } = useSettings();
  const lastStateRef = useRef<string>('');

  useEffect(() => {
    if (!(window as any).__TAURI_INTERNALS__) return; // Only run in Tauri desktop app

    const updatePresence = async () => {
      try {
        const { invoke } = await import('@tauri-apps/api/core');

        if (!settings.discordEnabled) {
          await invoke('clear_discord_presence');
          lastStateRef.current = 'cleared';
          return;
        }

        if (state.status === 'stopped' || !state.currentTrack) {
          await invoke('clear_discord_presence');
          lastStateRef.current = 'stopped';
          return;
        }

        if (state.status === 'paused' && !settings.discordShowPaused) {
          await invoke('clear_discord_presence');
          lastStateRef.current = 'paused_hidden';
          return;
        }

        const track = state.currentTrack;
        const details = track.title || 'Unknown Title';
        const stateStr = `by ${track.artists?.join(', ') || 'Unknown Artist'}`;
        
        let largeImage = 'icon'; // default fallback icon you upload to Discord Dev Portal
        
        // If they want to serve images and we have an album ID, point Discord to our server URL
        // Discord caches these, so it works perfectly if the server is publicly accessible
        if (settings.discordServeImages && track.albumId) {
          const publicServer = localStorage.getItem('nimusic_public_server');
          if (publicServer && publicServer.startsWith('http')) {
            largeImage = `${publicServer}/api/v1/artwork/albums/${track.albumId}`;
          }
        }

        const smallImage = state.status === 'playing' ? 'playing' : 'paused'; // assets you upload to Discord
        const smallText = state.status === 'playing' ? 'Playing' : 'Paused';
        
        const startTimestamp = state.status === 'playing' 
          ? Math.floor((Date.now() - state.positionMs) / 1000) 
          : null;

        // Create a signature to avoid spamming the same update over IPC
        const sig = `${details}|${stateStr}|${state.status}|${largeImage}`;
        if (lastStateRef.current === sig) return;
        lastStateRef.current = sig;

        await invoke('update_discord_presence', {
          details,
          stateStr,
          largeImage,
          largeText: track.album || 'Unknown Album',
          smallImage,
          smallText,
          startTimestamp
        });

      } catch (err) {
        console.warn('[Nimusic] Failed to update Discord presence:', err);
      }
    };

    // Debounce to prevent spamming IPC when scrubbing/skipping rapidly
    clearTimeout(updateDebounceTimeout);
    updateDebounceTimeout = setTimeout(updatePresence, 500);

  }, [
    state.status, 
    state.currentTrack?.id, 
    settings.discordEnabled, 
    settings.discordShowPaused, 
    settings.discordServeImages
  ]);
};
