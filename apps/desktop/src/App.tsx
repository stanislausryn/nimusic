import React from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Layout } from './components/Layout/Layout';
import { HomeView } from './views/HomeView/HomeView';
import { LibraryView } from './views/LibraryView/LibraryView';
import { SearchView } from './views/SearchView/SearchView';
import { AlbumDetailView } from './views/AlbumDetailView/AlbumDetailView';
import { ArtistDetailView } from './views/ArtistDetailView/ArtistDetailView';
import { SettingsView } from './views/SettingsView/SettingsView';
import { LyricsView } from './views/LyricsView/LyricsView';
import { PlaylistView } from './views/PlaylistView/PlaylistView';
import { AllGenresView } from './views/AllGenresView/AllGenresView';
import { MixView } from './views/MixView/MixView';
import { GenreView } from './views/GenreView/GenreView';
import { LocalFilesView } from './views/LocalFilesView/LocalFilesView';
import { LocalAlbumView } from './views/LocalFilesView/LocalAlbumView';
import { ScrollToTop } from './components/ScrollToTop/ScrollToTop';
import { LoginView } from './views/LoginView/LoginView';
import { FavoritesView } from './views/FavoritesView/FavoritesView';
import { HTML5PlayerEngine, type PlaybackState } from '@nimusic/player';
import { getApiBaseUrl, getToken, api } from './api/client';
import { ContextMenuProvider } from './components/ContextMenu/ContextMenuContext';
import './components/ContextMenu/ContextMenu.css';

import './app.css';
import { useTauriMediaEvents } from './hooks/useTauriMediaEvents';
import { useDiscordPresence } from './hooks/useDiscordPresence';
import { checkServerConnections } from './api/client';

const getDeviceId = () => {
  let id = localStorage.getItem('nim_device_id');
  if (!id) {
    id = 'dev_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('nim_device_id', id);
  }
  return id;
};

const initPlayer = () => {
  const token = getToken();
  const apiBase = getApiBaseUrl();
  const options: any = { apiBaseUrl: `${apiBase}/api/v1` };
  
  if (token) {
    options.wsUrl = apiBase.replace(/^http/, 'ws') + '/api/v1/ws';
    options.token = token;
    options.deviceId = getDeviceId();
  }
  // Provide native callbacks to player engine
  options.onNativeMetadata = (track: any, apiBaseUrl: string) => {
    invoke('update_media_metadata', {
      title: track.title,
      artist: track.artists ? track.artists.join(', ') : 'Unknown Artist',
      album: track.album || 'Unknown Album',
      artworkUrl: track.albumId ? `${apiBaseUrl}/artwork/albums/${track.albumId}` : null,
    }).catch(console.error);
  };
  options.onNativePlaybackStatus = (status: string) => {
    invoke('update_media_playback', { status }).catch(console.error);
    invoke('plugin:taskbar|set_playback_state', { isPlaying: status === 'playing' }).catch(console.error);
  };
  options.onNativeNavigationStatus = (previousEnabled: boolean, nextEnabled: boolean) => {
    invoke('plugin:taskbar|set_navigation_enabled', { previousEnabled, nextEnabled }).catch(console.error);
  };
  
  return new HTML5PlayerEngine(options);
};

// We create a single instance that persists. If they login/logout, a full app reload is recommended.
const player = initPlayer();

if ((import.meta as any).hot) {
  (import.meta as any).hot.dispose(() => {
    player.pause();
    // Assuming there's a destroy method, or just pause and clear src
    (player as any).audio.pause();
    (player as any).audio.removeAttribute('src');
    (player as any).audio.load();
  });
}

const ProtectedRoute = ({ children, engine }: { children: React.ReactNode; engine: any }) => {
  const [token, setTokenState] = React.useState(getToken());

  React.useEffect(() => {
    const handleLogout = () => {
      engine.pause();
      engine.clearQueue();
      setTokenState(null);
    };
    const handleLogin = () => setTokenState(getToken());
    window.addEventListener('nimusic:logout', handleLogout);
    window.addEventListener('nimusic:login', handleLogin);
    return () => {
      window.removeEventListener('nimusic:logout', handleLogout);
      window.removeEventListener('nimusic:login', handleLogin);
    };
  }, [engine]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const App: React.FC = () => {
  const [playerState, setPlayerState] = React.useState<PlaybackState>(player.getState());
  const navigate = useNavigate();

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'ArrowLeft') {
        navigate(-1);
      } else if (e.altKey && e.key === 'ArrowRight') {
        navigate(1);
      }
      
      // Disable F5 (Refresh), F3 (Search), F7 (Caret Browsing)
      if (['F5', 'F3', 'F7'].includes(e.key)) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  // Listen to native OS media keys (play/pause/next/prev) via Tauri
  useTauriMediaEvents(player);

  // Sync playback state to Discord Rich Presence
  useDiscordPresence(player, playerState);

  React.useEffect(() => {
    const unsubscribe = player.onStateChange(setPlayerState);
    
    // Explicitly initialize taskbar thumbnail (in case auto_attach is too early)
    invoke('plugin:taskbar|initialize').catch((e) => console.log('Taskbar init warning:', e));
    
    // Register device on startup
    const registerDevice = async () => {
      try {
        const token = getToken();
        if (token) {
          const getDeviceName = () => {
            const ua = navigator.userAgent;
            const os = ua.includes('Win') ? 'Windows' : ua.includes('Mac') ? 'Mac' : ua.includes('Linux') ? 'Linux' : 'Desktop';
            return `Nimusic on ${os}`;
          };
          const deviceId = getDeviceId();
          await api.client.post('/me/devices', {
            id: deviceId,
            name: getDeviceName(),
            type: 'desktop'
          });
        }
      } catch (err) {
        console.error('Failed to register device', err);
      }
    };
    registerDevice();
    
    return unsubscribe;
  }, []);

  // Tray Events
  React.useEffect(() => {
    let unlisteners: Array<() => void> = [];
    let isMounted = true;

    const setupTrayListeners = async () => {
      try {
        const unlistenPlayPause = await listen('tray-play-pause', () => {
          if (player.getState().status === 'playing') {
            player.pause();
          } else {
            player.resume();
          }
        });
        
        const unlistenNext = await listen('tray-next', () => player.next());
        const unlistenPrev = await listen('tray-prev', () => player.previous());

        if (isMounted) {
          unlisteners = [unlistenPlayPause, unlistenNext, unlistenPrev];
        } else {
          unlistenPlayPause();
          unlistenNext();
          unlistenPrev();
        }
      } catch (e) {
        // Ignored if not running in Tauri
      }
    };
    
    setupTrayListeners();
    
    return () => {
      isMounted = false;
      unlisteners.forEach(fn => fn());
    };
  }, []);

  // Global Keyboard Shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          if (player.getState().status === 'playing') player.pause();
          else player.resume();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (e.shiftKey) {
            player.previous();
          } else {
            const currentPos = player.getState().positionMs;
            player.seek(Math.max(0, currentPos - 5000));
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (e.shiftKey) {
            player.next();
          } else {
            const currentPos = player.getState().positionMs;
            const dur = player.getState().durationMs;
            player.seek(Math.min(dur, currentPos + 5000));
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Native Notifications
  const previousTrackId = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (playerState.currentTrack && playerState.currentTrack.id !== previousTrackId.current) {
      previousTrackId.current = playerState.currentTrack.id;
      
      const notify = async () => {
        try {
          let permissionGranted = await isPermissionGranted();
          if (!permissionGranted) {
            const permission = await requestPermission();
            permissionGranted = permission === 'granted';
          }
          if (permissionGranted) {
            sendNotification({
              title: 'Now Playing',
              body: `${playerState.currentTrack!.title} - ${playerState.currentTrack!.artists?.join(', ') || 'Unknown Artist'}`,
            });
          }
        } catch (err) {
          // Ignored if not running in Tauri
        }
      };
      notify();
    }
  }, [playerState.currentTrack]);



  return (
    <ContextMenuProvider>
      <ScrollToTop />
      <Routes>
        <Route path="/login" element={<LoginView />} />
        <Route path="/*" element={
          <ProtectedRoute engine={player}>
            <Layout player={player} playerState={playerState}>
              <Routes>
                <Route path="/" element={<Navigate to="/home" replace />} />
                <Route path="/home" element={<HomeView player={player} state={playerState} />} />
                <Route path="/search" element={<SearchView player={player} state={playerState} />} />
                <Route path="/library/:type?" element={<LibraryView player={player} state={playerState} />} />
                <Route path="/album/:id" element={<AlbumDetailView player={player} state={playerState} />} />
                <Route path="/artist/:id/:tab?" element={<ArtistDetailView player={player} state={playerState} />} />
                <Route path="/playlist/:id" element={<PlaylistView player={player} state={playerState} />} />
                <Route path="/mix/:id" element={<MixView player={player} state={playerState} />} />
                <Route path="/genres" element={<AllGenresView player={player} state={playerState} />} />
                <Route path="/genre/:name" element={<GenreView player={player} state={playerState} />} />
                <Route path="/favorites/:type" element={<FavoritesView player={player} state={playerState} />} />
                <Route path="/local-files" element={<LocalFilesView player={player} state={playerState} />} />
                <Route path="/local-album/:albumKey" element={<LocalAlbumView player={player} state={playerState} />} />
                <Route path="/settings" element={<SettingsView player={player} />} />
                <Route path="/lyrics" element={<LyricsView player={player} state={playerState} />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        } />
      </Routes>
    </ContextMenuProvider>
  );
};

export default App;
