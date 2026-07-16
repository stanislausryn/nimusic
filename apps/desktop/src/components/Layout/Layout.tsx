import React, { useState, useEffect } from 'react';
import { TitleBar } from '../TitleBar/TitleBar';
import { Sidebar } from '../Sidebar/Sidebar';
import { PlayerBar } from '../PlayerBar/PlayerBar';
import { QueuePanel } from '../QueuePanel/QueuePanel';
import { FullScreenPlayer } from '../FullScreenPlayer/FullScreenPlayer';
import { PlaylistModals } from '../PlaylistModals/PlaylistModals';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import './Layout.css';

interface LayoutProps {
  children: React.ReactNode;
  player: HTML5PlayerEngine;
  playerState: PlaybackState;
}

export const Layout: React.FC<LayoutProps> = ({ children, player, playerState }) => {
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.repeat) return; // Prevent glitches from holding the key down

      // Ignore if typing in an input field
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      
      // Allow F11 fullscreen globally
      if (e.key === 'F11') {
        if ((window as any).__TAURI_INTERNALS__) {
          // In Tauri, toggle OS fullscreen
          e.preventDefault();
          const { getCurrentWindow } = await import('@tauri-apps/api/window');
          const win = getCurrentWindow();
          const isFullscreen = await win.isFullscreen();
          
          if (!isFullscreen) {
            // Fix Windows DWM glitch: Unmaximize before going fullscreen
            const isMaximized = await win.isMaximized();
            if (isMaximized) {
              await win.unmaximize();
            }
          }
          
          await win.setFullscreen(!isFullscreen);
        } else {
          // In Browser, F11 naturally toggles OS fullscreen. We don't need to do anything.
        }
        return;
      }

      if (e.key.toLowerCase() === 'f') {
        setIsFullScreen(prev => !prev);
      }
    };
    
    const handleCustomToggle = () => {
      setIsFullScreen(prev => !prev);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('toggle-fullscreen', handleCustomToggle);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('toggle-fullscreen', handleCustomToggle);
    };
  }, []);

  return (
    <div className={`nim-app-layout ${isQueueOpen ? 'queue-open' : ''}`}>
      <TitleBar />
      <Sidebar player={player} />
      <main className="nim-main">
        {children}
      </main>
      <QueuePanel 
        player={player} 
        state={playerState} 
        isOpen={isQueueOpen} 
        onClose={() => setIsQueueOpen(false)} 
      />
      <PlayerBar 
        player={player} 
        state={playerState} 
        onToggleQueue={() => setIsQueueOpen(!isQueueOpen)} 
        isQueueOpen={isQueueOpen}
      />
      
      <FullScreenPlayer 
        player={player} 
        state={playerState} 
        isVisible={isFullScreen}
        onClose={() => setIsFullScreen(false)} 
      />
      <PlaylistModals />
    </div>
  );
};
