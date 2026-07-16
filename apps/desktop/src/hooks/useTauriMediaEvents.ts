import { useEffect } from 'react';
import type { HTML5PlayerEngine } from '@nimusic/player';
import { listen } from '@tauri-apps/api/event';

export function useTauriMediaEvents(player: HTML5PlayerEngine) {
  useEffect(() => {
    let unlistenPlay: (() => void) | undefined;
    let unlistenPause: (() => void) | undefined;
    let unlistenNext: (() => void) | undefined;
    let unlistenPrev: (() => void) | undefined;

    let unlistenTaskbarToggle: (() => void) | undefined;
    let unlistenTaskbarNext: (() => void) | undefined;
    let unlistenTaskbarPrev: (() => void) | undefined;

    // Use Tauri's listen directly
    const setup = async () => {
      try {
        listen('smtc-play', () => {
          player.resume();
        }).then((unlistener: () => void) => {
          unlistenPlay = unlistener;
        });

        listen('smtc-pause', () => {
          player.pause();
        }).then((unlistener: () => void) => {
          unlistenPause = unlistener;
        });

        listen('smtc-next', () => {
          player.next();
        }).then((unlistener: () => void) => {
          unlistenNext = unlistener;
        });

        listen('smtc-previous', () => {
          player.previous();
        }).then((unlistener: () => void) => {
          unlistenPrev = unlistener;
        });

        // Taskbar Thumbnail Toolbar Events
        listen('media-toggle', () => {
          const state = player.getState();
          if (state.status === 'playing') player.pause();
          else player.resume();
        }).then((unlistener: () => void) => {
          unlistenTaskbarToggle = unlistener;
        });

        listen('media-next', () => {
          player.next();
        }).then((unlistener: () => void) => {
          unlistenTaskbarNext = unlistener;
        });

        listen('media-prev', () => {
          player.previous();
        }).then((unlistener: () => void) => {
          unlistenTaskbarPrev = unlistener;
        });
      } catch (e) {
        console.error('Failed to setup Tauri media events:', e);
      }
    };
    
    setup();

    return () => {
      if (unlistenPlay) unlistenPlay();
      if (unlistenPause) unlistenPause();
      if (unlistenNext) unlistenNext();
      if (unlistenPrev) unlistenPrev();
      if (unlistenTaskbarToggle) unlistenTaskbarToggle();
      if (unlistenTaskbarNext) unlistenTaskbarNext();
      if (unlistenTaskbarPrev) unlistenTaskbarPrev();
    };
  }, [player]);
}
