import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { Database, Monitor, Shield, Volume2, Save, X, Moon, Sun, Music, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import type { HTML5PlayerEngine } from '@nimusic/player';
import { useSettings } from '../../hooks/useSettings';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';

interface SettingsViewProps {
  player?: HTML5PlayerEngine;
}

import { checkServerConnections, clearToken } from '../../api/client';
import { enable as enableAutostart, disable as disableAutostart, isEnabled as isAutostartEnabled } from '@tauri-apps/plugin-autostart';

// Shared Auto DJ enabled state – same subscribe/get as useAutoDJ hook
const AUTODJ_KEY = 'nimusic_autodj';
const CUSTOM_EVENT = 'nimusic_autodj_change';
function getAutoDJEnabled(): boolean { return localStorage.getItem(AUTODJ_KEY) === 'true'; }
function subscribeAutoDJ(cb: () => void) {
  window.addEventListener(CUSTOM_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(CUSTOM_EVENT, cb); window.removeEventListener('storage', cb); };
}
function setAutoDJEnabled(val: boolean) {
  localStorage.setItem(AUTODJ_KEY, val.toString());
  window.dispatchEvent(new Event(CUSTOM_EVENT));
}

export const SettingsView: React.FC<SettingsViewProps> = ({ player }) => {
  const queryClient = useQueryClient();
  const [localServer, setLocalServer] = useState('http://localhost:3000');
  const [publicServer, setPublicServer] = useState('');
  const [isEditingServer, setIsEditingServer] = useState(false);
  const [draftLocal, setDraftLocal] = useState('');
  const [draftPublic, setDraftPublic] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const { settings, updateSetting } = useSettings();

  const isAutoDJEnabled = useSyncExternalStore(subscribeAutoDJ, getAutoDJEnabled);
  const [autoDJMode, setAutoDJMode] = useState(() => localStorage.getItem('nimusic_autodj_mode') || 'Similar');
  const [autoDJCount, setAutoDJCount] = useState(() => parseInt(localStorage.getItem('nimusic_autodj_count') || '5', 10));
  const [autoDJTiming, setAutoDJTiming] = useState(() => parseInt(localStorage.getItem('nimusic_autodj_timing') || '2', 10));
  const [autoDJType, setAutoDJType] = useState<'songs' | 'albums'>(() => (localStorage.getItem('nimusic_autodj_type') as 'songs' | 'albums') || 'songs');
  const [openAtStartup, setOpenAtStartup] = useState(false);
  const [minimizeToTray, setMinimizeToTray] = useState(() => localStorage.getItem('nimusic_minimize_to_tray_on_startup') === 'true');

  useEffect(() => {
    if ((window as any).__TAURI_INTERNALS__) {
      isAutostartEnabled().then(setOpenAtStartup).catch(console.error);
    }
    const l = localStorage.getItem('nimusic_local_server') || 'http://localhost:3000';
    const p = localStorage.getItem('nimusic_public_server') || '';
    setLocalServer(l);
    setPublicServer(p);
    setDraftLocal(l);
    setDraftPublic(p);
  }, []);

  const handleToggleStartup = async (val: boolean) => {
    // Optimistically update the UI to feel responsive, especially in dev mode where OS-level autostart might fail
    const prev = openAtStartup;
    setOpenAtStartup(val);
    try {
      if (val) {
        await enableAutostart();
      } else {
        await disableAutostart();
      }
      // Re-sync with actual state if possible, otherwise rely on optimistic
      try {
        setOpenAtStartup(await isAutostartEnabled());
      } catch {
        // Ignored, fallback to optimistic value
      }
    } catch (e) {
      console.error('Failed to toggle autostart (this is expected in dev mode):', e);
      // We keep the optimistic update so the UI doesn't look broken in dev mode
    }
  };

  const handleToggleMinimize = (val: boolean) => {
    setMinimizeToTray(val);
    localStorage.setItem('nimusic_minimize_to_tray_on_startup', val.toString());
  };

  const handleSaveServer = async () => {
    const cleanLocal = draftLocal.trim().replace(/\/$/, '');
    const cleanPublic = draftPublic.trim().replace(/\/$/, '');
    
    localStorage.setItem('nimusic_local_server', cleanLocal);
    localStorage.setItem('nimusic_public_server', cleanPublic);
    setLocalServer(cleanLocal);
    setPublicServer(cleanPublic);
    setIsEditingServer(false);
    
    await checkServerConnections();
    
    if (player) {
      import('../../api/client').then(({ getApiBaseUrl }) => {
        player.updateApiBaseUrl(`${getApiBaseUrl()}/api/v1`);
      });
    }
  };

  return (
    <>
      <header className="nim-header">
        <h1>Settings</h1>
      </header>
      <div className="nim-content" style={{ width: '100%', maxWidth: '1000px', margin: '0 auto' }}>
        
        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'row', alignItems: 'center' }}>
          <Database size={32} color="var(--accent-primary)" style={{ marginRight: '1rem', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <h3>Server Connections</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
              Configure your local and public server addresses. The app will automatically connect to the best available server.
            </p>
            {!isEditingServer ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div><strong>Local Server:</strong> {localServer}</div>
                <div><strong>Public Server:</strong> {publicServer || 'Not configured'}</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Local Server IP (e.g. http://192.168.1.5:3000)</label>
                  <input 
                    type="text" 
                    value={draftLocal}
                    onChange={e => setDraftLocal(e.target.value)}
                    style={{
                      background: 'var(--bg-default)',
                      border: '1px solid var(--accent-primary)',
                      color: 'var(--text-primary)',
                      padding: '0.5rem',
                      borderRadius: '4px',
                      width: '100%',
                      marginTop: '0.25rem',
                      outline: 'none'
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Public Server URL (e.g. https://nimusic.my-domain.com)</label>
                  <input 
                    type="text" 
                    value={draftPublic}
                    onChange={e => setDraftPublic(e.target.value)}
                    style={{
                      background: 'var(--bg-default)',
                      border: '1px solid var(--accent-primary)',
                      color: 'var(--text-primary)',
                      padding: '0.5rem',
                      borderRadius: '4px',
                      width: '100%',
                      marginTop: '0.25rem',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>
            )}
          </div>
          {!isEditingServer ? (
            <button 
              className="nim-pb-btn-small" 
              onClick={() => setIsEditingServer(true)}
              style={{ border: '1px solid var(--border-subtle)', padding: '0.5rem 1rem', borderRadius: '4px', color: 'var(--text-primary)', marginLeft: '1rem' }}
            >
              Edit
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem', marginLeft: '1rem' }}>
              <button 
                className="nim-pb-btn-small" 
                onClick={handleSaveServer}
                style={{ backgroundColor: 'var(--accent-primary)', color: 'white', padding: '0.5rem', borderRadius: '4px' }}
                title="Save"
              >
                <Save size={18} />
              </button>
              <button 
                className="nim-pb-btn-small" 
                onClick={() => { setIsEditingServer(false); setDraftLocal(localServer); setDraftPublic(publicServer); }}
                style={{ border: '1px solid var(--border-subtle)', padding: '0.5rem', borderRadius: '4px', color: 'var(--text-primary)' }}
                title="Cancel"
              >
                <X size={18} />
              </button>
            </div>
          )}
        </div>

        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'row', alignItems: 'flex-start' }}>
          <Volume2 size={32} color="var(--accent-primary)" style={{ marginRight: '1rem', flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <h3>Playback</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Audio quality, output device, and crossfade.</p>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Streaming Quality</label>
              <Select 
                value={settings.streamingQuality}
                onChange={val => updateSetting('streamingQuality', val as any)}
                options={[
                  { label: 'Original (FLAC/WAV/MP3)', value: 'original' },
                  { label: 'High (320kbps MP3)', value: '320' },
                  { label: 'Normal (128kbps MP3)', value: '128' }
                ]}
              />
            </div>
          </div>
        </div>



        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: '1.5rem' }}>
            <Music size={32} color="var(--accent-primary)" style={{ marginRight: '1rem', flexShrink: 0 }} />
            <div>
              <h3>Discord</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Configure Discord Rich Presence integration.</p>
            </div>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>Discord rich presence</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Enable playback status in Discord rich presence. Image keys are: icon, playing, and paused</div>
              </div>
              <Toggle checked={settings.discordEnabled} onChange={val => updateSetting('discordEnabled', val)} />
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>Show rich presence when paused</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>When enabled, status will show when player is paused</div>
              </div>
              <Toggle checked={settings.discordShowPaused} onChange={val => updateSetting('discordShowPaused', val)} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>Serve Discord images from server</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: '500px' }}>Share cover art for Discord rich presence from server itself. Discord uses a bot to fetch images, so your server must be reachable from the public internet</div>
              </div>
              <Toggle checked={settings.discordServeImages} onChange={val => updateSetting('discordServeImages', val)} />
            </div>
          </div>
        </div>

        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <Music size={32} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
              <div>
                <h3>Auto DJ</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Keep the music playing when the queue ends.</p>
              </div>
            </div>
            <Toggle 
              checked={isAutoDJEnabled} 
              onChange={(val) => {
                setAutoDJEnabled(val);
              }} 
            />
          </div>
          
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', background: 'var(--bg-default)', borderRadius: '6px', padding: '0.25rem', overflow: 'hidden' }}>
              <div 
                style={{ flex: 1, textAlign: 'center', padding: '0.5rem', background: autoDJType === 'songs' ? 'var(--bg-surface)' : 'transparent', borderRadius: '4px', color: autoDJType === 'songs' ? 'var(--text-primary)' : 'var(--text-secondary)', fontSize: '0.9rem', cursor: 'pointer', fontWeight: autoDJType === 'songs' ? 600 : 400 }}
                onClick={() => { setAutoDJType('songs'); localStorage.setItem('nimusic_autodj_type', 'songs'); }}
              >Songs</div>
              <div 
                style={{ flex: 1, textAlign: 'center', padding: '0.5rem', background: autoDJType === 'albums' ? 'var(--bg-surface)' : 'transparent', borderRadius: '4px', color: autoDJType === 'albums' ? 'var(--text-primary)' : 'var(--text-secondary)', fontSize: '0.9rem', cursor: 'pointer', fontWeight: autoDJType === 'albums' ? 600 : 400 }}
                onClick={() => { setAutoDJType('albums'); localStorage.setItem('nimusic_autodj_type', 'albums'); }}
              >Albums</div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.95rem' }}>Song selection mode</h4>
              <Select 
                value={autoDJMode}
                onChange={(val) => {
                  setAutoDJMode(val);
                  localStorage.setItem('nimusic_autodj_mode', val);
                }}
                options={[
                  { value: 'Similar', label: 'Similar' },
                  { value: 'Random', label: 'Random' }
                ]}
              />
            </div>

            <div>
              <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '0.95rem' }}>Item count</h4>
              <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>The number of items attempted to be added to the queue</p>
              <input 
                type="number" 
                value={autoDJCount}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 1;
                  setAutoDJCount(val);
                  localStorage.setItem('nimusic_autodj_count', val.toString());
                }}
                min={1} max={50}
                style={{
                  background: 'var(--bg-default)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)',
                  padding: '0.5rem', borderRadius: '4px', width: '100%', outline: 'none'
                }}
              />
            </div>

            <div>
              <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '0.95rem' }}>Timing</h4>
              <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>The number of songs remaining in the queue before auto DJ is triggered</p>
              <input 
                type="number" 
                value={autoDJTiming}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 0;
                  setAutoDJTiming(val);
                  localStorage.setItem('nimusic_autodj_timing', val.toString());
                }}
                min={0} max={10}
                style={{
                  background: 'var(--bg-default)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)',
                  padding: '0.5rem', borderRadius: '4px', width: '100%', outline: 'none'
                }}
              />
            </div>
          </div>
        </div>

        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: '1.5rem', width: '100%', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <FolderOpen size={32} color="var(--accent-primary)" style={{ marginRight: '1rem', flexShrink: 0 }} />
              <div>
                <h3>Local Files</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Play music stored on your computer.</p>
              </div>
            </div>
            <Toggle 
              checked={settings.localFilesEnabled} 
              onChange={val => updateSetting('localFilesEnabled', val)} 
            />
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%', opacity: settings.localFilesEnabled ? 1 : 0.5, pointerEvents: settings.localFilesEnabled ? 'auto' : 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: '500' }}>Music Directories</div>
              <button 
                className="nim-pb-btn-small"
                onClick={async () => {
                  try {
                    const { open } = await import('@tauri-apps/plugin-dialog');
                    const selected = await open({ directory: true, multiple: false });
                    if (selected && typeof selected === 'string' && !settings.localFilesDirs.includes(selected)) {
                      updateSetting('localFilesDirs', [...settings.localFilesDirs, selected]);
                    }
                  } catch (e) {
                    console.error('Failed to open dialog', e);
                  }
                }}
                style={{ backgroundColor: 'var(--accent-primary)', color: 'white', padding: '0.4rem 0.8rem', borderRadius: '4px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}
              >
                <Plus size={16} /> Add Folder
              </button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {settings.localFilesDirs.length === 0 ? (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>No directories added yet.</div>
              ) : (
                settings.localFilesDirs.map(dir => (
                  <div key={dir} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-surface)', padding: '0.5rem', borderRadius: '4px' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', wordBreak: 'break-all' }}>{dir}</span>
                    <button 
                      className="nim-icon-btn"
                      onClick={() => {
                        updateSetting('localFilesDirs', settings.localFilesDirs.filter(d => d !== dir));
                      }}
                      title="Remove directory"
                    >
                      <Trash2 size={16} color="var(--text-secondary)" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: '1.5rem' }}>
            <Monitor size={32} color="var(--accent-primary)" style={{ marginRight: '1rem', flexShrink: 0 }} />
            <div>
              <h3>Startup</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Manage how Nimusic behaves when you start your computer.</p>
            </div>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>Open at startup</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Launch Nimusic automatically when you log in.</div>
              </div>
              <Toggle checked={openAtStartup} onChange={handleToggleStartup} />
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: openAtStartup ? 1 : 0.5, pointerEvents: openAtStartup ? 'auto' : 'none' }}>
              <div>
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>Minimize to tray on startup</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Hide the main window when opening automatically.</div>
              </div>
              <Toggle checked={minimizeToTray} onChange={handleToggleMinimize} />
            </div>
          </div>
        </div>

        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'row', alignItems: 'center' }}>
          <Shield size={32} color="var(--accent-primary)" style={{ marginRight: '1rem', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <h3>Account</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Manage your profile and authentication.</p>
          </div>
          <button 
            className="nim-pb-btn-small" 
            onClick={() => clearToken()}
            style={{ backgroundColor: '#ef4444', color: 'white', padding: '0.5rem 1rem', borderRadius: '4px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            Logout
          </button>
        </div>

        <div className="nim-card" style={{ width: '100%', marginBottom: '1.5rem', flexDirection: 'row', alignItems: 'center' }}>
          <Database size={32} color="var(--accent-primary)" style={{ marginRight: '1rem', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <h3>Library Sync</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Fetch the latest metadata from the server.</p>
          </div>
          <button 
            className="nim-pb-btn-small" 
            disabled={isSyncing}
            onClick={() => {
              setIsSyncing(true);
              queryClient.invalidateQueries();
              setTimeout(() => setIsSyncing(false), 1500);
            }}
            style={{ 
              backgroundColor: isSyncing ? 'var(--bg-elevated)' : 'var(--accent-primary)', 
              color: 'white', 
              padding: '0.5rem 1rem', 
              borderRadius: '4px', 
              border: isSyncing ? '1px solid var(--border-subtle)' : 'none', 
              cursor: isSyncing ? 'default' : 'pointer' 
            }}
          >
            {isSyncing ? 'Synced!' : 'Sync Metadata'}
          </button>
        </div>

      </div>
    </>
  );
};


