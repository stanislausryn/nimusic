import React, { useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, ListMusic, Mic2, MonitorSpeaker } from 'lucide-react';
import { usePlayer } from '../App';
import { QueuePanel } from './QueuePanel';
import { LyricsPanel } from './LyricsPanel';
import { DevicesPanel } from './DevicesPanel';
import { ActionMenu } from './ActionMenu';
import { GetInfoModal } from './GetInfoModal';
import './PlayerBar.css';

import { useInterpolatedProgress } from '../hooks/useInterpolatedProgress';

export const PlayerBar = () => {
  const { player, state } = usePlayer();
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useInterpolatedProgress(state, isDragging);
  const [showQueue, setShowQueue] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [showDevices, setShowDevices] = useState(false);
  const [infoModalItem, setInfoModalItem] = React.useState<{type: 'track'|'album'|'artist'|'playlist', item: any} | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input or textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      
      if (e.code === 'Space') {
        e.preventDefault();
        if (state.status === 'playing') player.pause();
        else player.resume();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.status, player]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newPos = parseFloat(e.target.value);
    setProgress(newPos);
    player.seek(newPos);
  };

  if (!state.currentTrack) return null;

  return (
    <div className="admin-player-bar">
      <div className="admin-player-info">
        <div 
          className="admin-player-art"
          style={{ backgroundImage: `url(/api/v1/artwork/albums/${state.currentTrack.albumId})` }}
        />
        <div className="admin-player-text">
          <div className="admin-player-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {state.currentTrack.title}
            <ActionMenu type="track" item={state.currentTrack} onGetInfo={(type, item) => setInfoModalItem({type, item})} />
          </div>
          <div className="admin-player-artist">{state.currentTrack.artists?.join(', ')}</div>
        </div>
      </div>

      <div className="admin-player-controls">
        <div className="admin-player-buttons">
          <button className="btn-icon" onClick={() => player.previous()}><SkipBack size={20} /></button>
          <button className="btn-icon play-btn" onClick={() => state.status === 'playing' ? player.pause() : player.resume()}>
            {state.status === 'playing' ? <Pause size={24} fill="#000" /> : <Play size={24} fill="#000" />}
          </button>
          <button className="btn-icon" onClick={() => player.next()}><SkipForward size={20} /></button>
        </div>
        <div className="admin-player-progress">
          <span>{Math.floor(progress / 60000)}:{String(Math.floor((progress % 60000) / 1000)).padStart(2, '0')}</span>
          <input 
            type="range" 
            min="0" 
            max={state.durationMs || 1} 
            value={progress}
            onChange={handleSeek}
            onMouseDown={() => setIsDragging(true)}
            onMouseUp={() => setIsDragging(false)}
            onTouchStart={() => setIsDragging(true)}
            onTouchEnd={() => setIsDragging(false)}
          />
          <span>{Math.floor((state.durationMs || 0) / 60000)}:{String(Math.floor(((state.durationMs || 0) % 60000) / 1000)).padStart(2, '0')}</span>
        </div>
      </div>

      <div className="admin-player-volume" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <button 
          className="btn-icon" 
          onClick={() => { setShowLyrics(!showLyrics); setShowQueue(false); setShowDevices(false); }}
          style={{ color: showLyrics ? 'var(--primary)' : 'white' }}
        >
          <Mic2 size={20} />
        </button>
        <button 
          className="btn-icon" 
          onClick={() => { setShowQueue(!showQueue); setShowLyrics(false); setShowDevices(false); }}
          style={{ color: showQueue ? 'var(--primary)' : 'white' }}
        >
          <ListMusic size={20} />
        </button>
        <button 
          className="btn-icon devices-btn" 
          onClick={() => { setShowDevices(!showDevices); setShowQueue(false); setShowLyrics(false); }}
          style={{ color: showDevices ? 'var(--primary)' : 'white' }}
          title="Connect to a device"
        >
          <MonitorSpeaker size={20} />
        </button>
        <Volume2 size={20} />
        <input 
          type="range" 
          min="0" 
          max="1" 
          step="0.01" 
          value={state.volume}
          onChange={(e) => player.setVolume(parseFloat(e.target.value))}
          style={{ width: '80px' }}
        />
      </div>

      <QueuePanel isOpen={showQueue} onClose={() => setShowQueue(false)} />
      <LyricsPanel isOpen={showLyrics} onClose={() => setShowLyrics(false)} />
      <DevicesPanel 
        isOpen={showDevices} 
        onClose={() => setShowDevices(false)}
        activeDeviceId={state.activeDeviceId || null}
        localDeviceId={state.localDeviceId || null}
        player={player}
        state={state}
      />
      {infoModalItem && (
        <GetInfoModal type={infoModalItem.type} item={infoModalItem.item} onClose={() => setInfoModalItem(null)} />
      )}
    </div>
  );
};
