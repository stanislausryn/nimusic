import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { RefreshCcw } from 'lucide-react';
import { useQuery, useMutation, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from './api';
import { LoginView } from './views/LoginView';
import { UsersView } from './views/UsersView';
import { AlbumsView } from './views/AlbumsView';
import { AlbumDetailView } from './views/AlbumDetailView';
import { ArtistsView } from './views/ArtistsView';
import { ArtistDetailView } from './views/ArtistDetailView';
import { TracksView } from './views/TracksView';
import { FavoritesView } from './views/FavoritesView';
import { PlaylistsView } from './views/PlaylistsView';
import { PlaylistDetailView } from './views/PlaylistDetailView';
import { GenresView } from './views/GenresView';
import { GenreDetailView } from './views/GenreDetailView';
import { PlayerBar } from './components/PlayerBar';
import { Sidebar } from './components/Sidebar';
import { PlaylistSelectModal } from './components/PlaylistSelectModal';
import { PlaylistModals } from './components/PlaylistModals';
import { GetInfoProvider } from './components/GetInfoContext';
import { HTML5PlayerEngine, type PlaybackState } from '@nimusic/player';
import './index.css';

export const PlayerContext = React.createContext<{ player: HTML5PlayerEngine, state: PlaybackState } | null>(null);
export const usePlayer = () => {
  const ctx = React.useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
};

// Simple global toast system
let toastTimeout: any = null;
let toastListener: (msg: string) => void = () => {};
export const showToast = (message: string) => toastListener(message);

const ToastContainer = () => {
  const [toast, setToast] = React.useState('');
  
  React.useEffect(() => {
    toastListener = (msg) => {
      setToast(msg);
      clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => setToast(''), 3000);
    };
  }, []);

  if (!toast) return null;

  return (
    <div style={{
      position: 'fixed', bottom: '100px', left: '20px', 
      background: 'var(--primary)', color: '#000', 
      padding: '12px 24px', borderRadius: '8px', 
      boxShadow: '0 4px 12px rgba(0,0,0,0.3)', zIndex: 9999,
      fontWeight: 500, transition: 'opacity 0.2s',
      animation: 'slideUp 0.3s ease-out'
    }}>
      {toast}
      <style>{`
        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      refetchOnMount: 'always',
      refetchOnWindowFocus: true,
    },
  },
});

const SettingsView = () => {
  let user: any = null;
  try {
    user = JSON.parse(localStorage.getItem('nim_admin_user') || 'null');
  } catch (e) {}
  const isAdmin = user?.role === 'admin';
  const [formData, setFormData] = React.useState({ serverName: '', password: '', confirmPassword: '', lastfm_api_key: '' });

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const res = await api.get('/settings');
      return res.data;
    }
  });

  React.useEffect(() => {
    if (settings) {
      setFormData(prev => ({ 
        ...prev, 
        serverName: settings.serverName || 'My Nimusic Server',
        lastfm_api_key: settings.lastfm_api_key || ''
      }));
    }
  }, [settings]);

  const saveSettings = useMutation({
    mutationFn: async (newSettings: Record<string, string>) => {
      await api.post('/settings', newSettings);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      showToast('Settings saved successfully!');
    }
  });

  const changePassword = useMutation({
    mutationFn: async (password: string) => {
      await api.put('/users/me/password', { password });
    },
    onSuccess: () => {
      setFormData(prev => ({ ...prev, password: '', confirmPassword: '' }));
      showToast('Password updated successfully!');
    },
    onError: () => showToast('Failed to change password')
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {isAdmin && (
        <div className="card">
          <h2>General Settings</h2>
          <p>Configure your Nimusic server instance.</p>
          <div className="form-group">
            <label>Server Name</label>
            <input 
              type="text" 
              value={formData.serverName} 
              onChange={e => setFormData({ ...formData, serverName: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Last.fm API Key</label>
            <input 
              type="password"
              value={formData.lastfm_api_key} 
              onChange={e => setFormData({ ...formData, lastfm_api_key: e.target.value })}
              placeholder={settings?.lastfm_api_key ? '••••••••••••••••' : 'Optional: Used for fetching rich metadata'}
            />
          </div>
          <button 
            className="btn btn-primary"
            onClick={() => saveSettings.mutate({ 
              serverName: formData.serverName,
              lastfm_api_key: formData.lastfm_api_key 
            })}
            disabled={saveSettings.isPending}
          >
            {saveSettings.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}

      {isAdmin && (
        <div className="card" style={{ marginTop: '20px' }}>
          <h2>System Tools</h2>
          <p>Utilities for maintaining your Nimusic server.</p>
          <button 
            className="btn"
            style={{ background: 'var(--primary)', color: '#000' }}
            onClick={async () => {
              try {
                await api.post('/system/fetch-metadata');
                showToast('Started background fetch for missing metadata!');
              } catch (err) {
                showToast('Failed to trigger metadata fetch');
              }
            }}
          >
            Fetch Missing Metadata (Last.fm)
          </button>
        </div>
      )}

      <div className="card">
        <h2>Change Password</h2>
        <div className="form-group">
          <label>New Password</label>
          <input 
            type="password" 
            value={formData.password} 
            onChange={e => setFormData({ ...formData, password: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>Confirm Password</label>
          <input 
            type="password" 
            value={formData.confirmPassword} 
            onChange={e => setFormData({ ...formData, confirmPassword: e.target.value })}
          />
        </div>
        <button 
          className="btn btn-primary"
          onClick={() => {
            if (formData.password !== formData.confirmPassword) return showToast("Passwords don't match");
            if (formData.password.length < 4) return showToast("Password too short");
            changePassword.mutate(formData.password);
          }}
          disabled={changePassword.isPending || !formData.password}
        >
          {changePassword.isPending ? 'Saving...' : 'Update Password'}
        </button>
      </div>
    </div>
  );
};

const DirectoriesView = () => {
  const [newDir, setNewDir] = React.useState('');

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const res = await api.get('/settings');
      return res.data;
    }
  });

  const saveDirectories = useMutation({
    mutationFn: async (dirs: string[]) => {
      await api.post('/settings', { music_directories: JSON.stringify(dirs) });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] })
  });

  const scanLibrary = useMutation({
    mutationFn: async () => {
      await api.post('/library/scan', {});
    },
    onSuccess: () => showToast('Scan initiated!')
  });

  const directories: string[] = React.useMemo(() => {
    if (!settings?.music_directories) return [];
    try {
      return typeof settings.music_directories === 'string' 
        ? JSON.parse(settings.music_directories) 
        : settings.music_directories;
    } catch(e) { return []; }
  }, [settings]);

  const handleAdd = () => {
    if (!newDir) return;
    if (!directories.includes(newDir)) {
      saveDirectories.mutate([...directories, newDir]);
      setNewDir('');
    }
  };

  const handleRemove = (dir: string) => {
    saveDirectories.mutate(directories.filter(d => d !== dir));
  };

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="card">
      <div className="card-header" style={{ marginBottom: '20px' }}>
        <h2>Music Directories</h2>
        <button className="btn btn-primary" onClick={() => scanLibrary.mutate()} disabled={scanLibrary.isPending}>
          <RefreshCcw size={16} style={{ marginRight: '8px' }} />
          Rescan Now
        </button>
      </div>
      
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <input 
          type="text" 
          placeholder="/absolute/path/to/music" 
          value={newDir} 
          onChange={e => setNewDir(e.target.value)} 
          style={{ flex: 1, padding: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '4px', color: 'white' }}
        />
        <button className="btn btn-primary" onClick={handleAdd} disabled={saveDirectories.isPending}>Add</button>
      </div>

      <table className="data-table">
        <thead>
          <tr>
            <th>Path</th>
            <th style={{ width: '100px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {directories.length === 0 ? (
            <tr><td colSpan={2} style={{ textAlign: 'center' }}>No directories configured</td></tr>
          ) : directories.map(dir => (
            <tr key={dir}>
              <td>{dir}</td>
              <td>
                <button className="btn btn-icon" onClick={() => handleRemove(dir)} disabled={saveDirectories.isPending}>
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const SystemView = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['system-stats'],
    queryFn: async () => {
      const res = await api.get('/system/stats');
      return res.data.data;
    }
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="card">
      <h2>System Status</h2>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{data?.tracks || 0}</div>
          <div className="stat-label">Total Tracks</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data?.albums || 0}</div>
          <div className="stat-label">Total Albums</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data?.artists || 0}</div>
          <div className="stat-label">Total Artists</div>
        </div>
      </div>
    </div>
  );
};

const Layout = () => {
  let user: any = null;
  try {
    user = JSON.parse(localStorage.getItem('nim_admin_user') || 'null');
  } catch (e) {}

  return (
    <div className="admin-layout">
      <Sidebar />
      <main className="admin-main">
        <header className="admin-header">
          <h2>Dashboard</h2>
          <div className="user-profile">{user?.username || 'User'}</div>
        </header>
        <div className="admin-content" style={{ paddingBottom: '100px' }}>
          <Outlet />
        </div>
      </main>
      <PlayerBar />
    </div>
  );
};

const App = () => {
  const getDeviceId = () => {
    let id = sessionStorage.getItem('nim_device_id');
    if (!id) {
      id = 'dev_' + Math.random().toString(36).substring(2, 11);
      sessionStorage.setItem('nim_device_id', id);
    }
    return id;
  };

  const [player] = React.useState(() => {
    const token = localStorage.getItem('nim_admin_token');
    const options: any = { apiBaseUrl: '/api/v1' };
    
    if (token) {
      options.wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/v1/ws`;
      options.token = token;
      options.deviceId = getDeviceId();
    }
    
    return new HTML5PlayerEngine(options);
  });
  
  const [playerState, setPlayerState] = React.useState<PlaybackState>(player.getState());

  React.useEffect(() => {
    const unsubscribe = player.onStateChange(setPlayerState);
    
    // Register device
    const registerDevice = async () => {
      try {
        const token = localStorage.getItem('nim_admin_token');
        if (token) {
          const getDeviceName = () => {
            const ua = navigator.userAgent;
            const os = ua.includes('Win') ? 'Windows' : ua.includes('Mac') ? 'Mac' : ua.includes('Linux') ? 'Linux' : 'Device';
            const browser = ua.includes('Edg') ? 'Edge' : ua.includes('Chrome') ? 'Chrome' : ua.includes('Firefox') ? 'Firefox' : ua.includes('Safari') ? 'Safari' : 'Browser';
            return `${os} ${browser}`;
          };
          const deviceId = getDeviceId();
          await api.post('/me/devices', {
            id: deviceId,
            name: getDeviceName(),
            type: 'web'
          });
        }
      } catch (err) {
        console.error('Failed to register device', err);
      }
    };
    registerDevice();
    
    return unsubscribe;
  }, [player]);

  return (
    <QueryClientProvider client={queryClient}>
      <PlayerContext.Provider value={{ player, state: playerState }}>
        <BrowserRouter basename="/app">
          <GetInfoProvider>
            <Routes>
              <Route path="/login" element={<LoginView />} />
              <Route path="/" element={<Layout />}>
                <Route index element={<Navigate to="/album" replace />} />
                <Route path="album" element={<AlbumsView />} />
                <Route path="album/:id" element={<AlbumDetailView />} />
                <Route path="artist" element={<ArtistsView />} />
                <Route path="artist/:id" element={<ArtistDetailView />} />
                <Route path="track" element={<TracksView />} />
                <Route path="favorites" element={<FavoritesView />} />
                <Route path="playlists" element={<PlaylistsView />} />
                <Route path="playlist/:id" element={<PlaylistDetailView />} />
                <Route path="genres" element={<GenresView />} />
                <Route path="genre/:id" element={<GenreDetailView />} />
                <Route path="settings" element={<SettingsView />} />
                <Route path="users" element={<UsersView />} />
                <Route path="directories" element={<DirectoriesView />} />
                <Route path="system" element={<SystemView />} />
              </Route>
            </Routes>
          </GetInfoProvider>
        </BrowserRouter>
      </PlayerContext.Provider>
      <PlaylistModals />
      <PlaylistSelectModal />
      <ToastContainer />
    </QueryClientProvider>
  );
};

export default App;
