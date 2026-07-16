import React, { useEffect, useState, useRef } from 'react';
import { 
  Play, Pause, SkipBack, SkipForward, 
  Shuffle, Repeat, Volume2, VolumeX, Repeat1, ListMusic, Mic2, MonitorSpeaker, Heart, MoreVertical, Maximize2
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import { DevicesMenu } from './DevicesMenu';
import './PlayerBar.css';

interface PlayerBarProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
  onToggleQueue?: () => void;
  isQueueOpen?: boolean;
}

function formatTime(ms: number): string {
  if (isNaN(ms) || ms < 0) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

import { useInterpolatedProgress } from '../../hooks/useInterpolatedProgress';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { useNavigateToArtist } from '../../hooks/useNavigateToArtist';

export const PlayerBar: React.FC<PlayerBarProps> = ({ player, state, onToggleQueue, isQueueOpen }) => {
  const [isDraggingProgress, setIsDraggingProgress] = useState(false);
  const [localProgress, setLocalProgress] = useInterpolatedProgress(state, isDraggingProgress);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [localVolume, setLocalVolume] = useState(state.volume);
  const [isScrubbingVolume, setIsScrubbingVolume] = useState(false);
  const [isEditingVolume, setIsEditingVolume] = useState(false);
  const [volumeInput, setVolumeInput] = useState('');
  const { showTrackMenu } = useAppContextMenu(player);
  const progressRef = useRef<HTMLDivElement>(null);
  const volumeRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const navigateToArtist = useNavigateToArtist();

  const { data: favorites } = useQuery({
    queryKey: ['favorites'],
    queryFn: async () => api.getFavorites()
  });

  const favoriteSet = new Set(favorites || []);

  const toggleFavorite = useMutation({
    mutationFn: async ({ trackId, isFavorite }: { trackId: string, isFavorite: boolean }) => {
      await api.toggleFavorite(trackId, isFavorite);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    }
  });

  const [showDevices, setShowDevices] = useState(false);

  useEffect(() => {
    if (!isDraggingVolume) {
      setLocalVolume(state.volume);
    }
  }, [state.volume, isDraggingVolume]);

  const handlePlayPause = () => {
    if (state.status === 'playing' || state.status === 'buffering') {
      player.pause();
    } else {
      player.resume().catch(console.error);
    }
  };

  const handleShuffle = () => {
    player.setShuffle(!state.shuffle);
  };

  const handleRepeat = () => {
    if (state.repeat === 'off') player.setRepeat('all');
    else if (state.repeat === 'all') player.setRepeat('one');
    else player.setRepeat('off');
  };

  const handleVolume = () => {
    if (state.muted) {
      player.unmute();
    } else {
      player.mute();
    }
  };

  const handleProgressDown = (e: React.MouseEvent) => {
    setIsDraggingProgress(true);
    updateProgressFromEvent(e.clientX);
  };

  const updateProgressFromEvent = (clientX: number) => {
    if (!progressRef.current || state.durationMs === 0) return;
    const rect = progressRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setLocalProgress(percent * state.durationMs);
    player.seek(percent * state.durationMs);
  };

  const handleVolumeDown = (e: React.MouseEvent) => {
    setIsDraggingVolume(true);
    updateVolumeFromEvent(e.clientX);
  };

  const updateVolumeFromEvent = (clientX: number) => {
    if (!volumeRef.current) return;
    const rect = volumeRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setLocalVolume(percent);
    player.setVolume(percent);
    if (percent > 0 && state.muted) {
      player.unmute();
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingProgress) updateProgressFromEvent(e.clientX);
      if (isDraggingVolume) updateVolumeFromEvent(e.clientX);
    };

    const handleMouseUp = () => {
      setIsDraggingProgress(false);
      setIsDraggingVolume(false);
    };

    if (isDraggingProgress || isDraggingVolume) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingProgress, isDraggingVolume, state.durationMs]);

  const progressPercent = state.durationMs > 0 
    ? (localProgress / state.durationMs) * 100 
    : 0;

  const currentVolumePercent = state.muted ? 0 : Math.round(localVolume * 100);

  return (
    <footer className="nim-playerbar">
      {/* Left: Track Info */}
      <div className="nim-pb-info">
        {state.currentTrack ? (
          <>
            <div 
              className="nim-pb-cover-placeholder"
              style={state.currentTrack.albumId ? {
                backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${state.currentTrack.albumId})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              } : undefined}
            ></div>
            <div className="nim-pb-meta">
              <div className="nim-pb-title">{state.currentTrack.title}</div>
              <div className="nim-pb-artist">
                {Array.isArray(state.currentTrack.artists) ? state.currentTrack.artists.map((artist, idx) => (
                  <React.Fragment key={idx}>
                    <span 
                      className="clickable-name"
                      onClick={() => navigateToArtist(artist)}
                    >
                      {artist}
                    </span>
                    {idx < state.currentTrack!.artists.length - 1 && ', '}
                  </React.Fragment>
                )) : (typeof state.currentTrack.artists === 'string' ? state.currentTrack.artists : 'Unknown Artist')}
                {state.currentTrack.album && state.currentTrack.album !== 'Unknown Album' && state.currentTrack.albumId && (
                  <span className="nim-pb-album"> • <span className="clickable-name" onClick={() => navigate(`/album/${state.currentTrack!.albumId}`)}>{state.currentTrack.album}</span></span>
                )}
                {state.currentTrack.album && state.currentTrack.album !== 'Unknown Album' && !state.currentTrack.albumId && (
                  <span className="nim-pb-album"> • {state.currentTrack.album}</span>
                )}
              </div>
            </div>
            <button 
              className="nim-pb-btn-small" 
              style={{ marginLeft: '1rem', alignSelf: 'center', color: favoriteSet.has(state.currentTrack.id) ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
              onClick={() => toggleFavorite.mutate({ 
                trackId: state.currentTrack!.id, 
                isFavorite: !favoriteSet.has(state.currentTrack!.id) 
              })}
            >
              <Heart size={18} fill={favoriteSet.has(state.currentTrack.id) ? 'currentColor' : 'none'} />
            </button>
            <button 
              className="nim-pb-btn-small" 
              style={{ marginLeft: '4px', alignSelf: 'center', color: 'var(--text-secondary)' }}
              onClick={(e) => showTrackMenu(e, state.currentTrack!)}
            >
              <MoreVertical size={18} />
            </button>
          </>
        ) : (
          <div className="nim-pb-meta">
            <div className="nim-pb-title">Nothing playing</div>
          </div>
        )}
      </div>

      {/* Center: Controls & Scrubber */}
      <div className="nim-pb-center">
        <div className="nim-pb-controls">
          <button 
            className={`nim-pb-btn-small ${state.shuffle ? 'active' : ''}`} 
            onClick={handleShuffle}
          >
            <Shuffle size={16} />
          </button>
          
          <button className="nim-pb-btn" onClick={() => player.previous()}>
            <SkipBack size={20} fill="currentColor" />
          </button>
          
          <button className="nim-pb-btn-main" onClick={handlePlayPause}>
            {state.status === 'playing' || state.status === 'buffering' ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" className="play-icon" />
            )}
          </button>
          
          <button className="nim-pb-btn" onClick={() => player.next()}>
            <SkipForward size={20} fill="currentColor" />
          </button>
          
          <button 
            className={`nim-pb-btn-small ${state.repeat !== 'off' ? 'active' : ''}`} 
            onClick={handleRepeat}
          >
            {state.repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
          </button>
        </div>
        
        <div className="nim-pb-scrubber-row">
          <span className="nim-pb-time">{formatTime(localProgress)}</span>
          <div className="nim-pb-progress-bg" ref={progressRef} onMouseDown={handleProgressDown}>
            <div className="nim-pb-progress-fill" style={{ width: `${progressPercent}%` }}></div>
            <div className="nim-pb-progress-thumb" style={{ left: `${progressPercent}%` }}></div>
          </div>
          <span className="nim-pb-time">{formatTime(state.durationMs)}</span>
        </div>
      </div>

      {/* Right: Extra Controls (Volume etc) */}
      <div className="nim-pb-extra">
        <button className={`nim-pb-btn-small ${location.pathname === '/lyrics' ? 'active' : ''}`} onClick={() => {
          if (location.pathname === '/lyrics') {
            navigate(-1);
          } else {
            navigate('/lyrics');
          }
        }} title="Lyrics">
          <Mic2 size={18} />
        </button>
        <button className={`nim-pb-btn-small ${isQueueOpen ? 'active' : ''}`} onClick={onToggleQueue} title="Queue">
          <ListMusic size={18} />
        </button>
        <button 
          className={`nim-pb-btn-small ${showDevices ? 'active' : ''}`} 
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setShowDevices(!showDevices)} 
          title="Connect to a device"
        >
          <MonitorSpeaker size={18} />
        </button>
        <button 
          className="nim-pb-btn-small" 
          onClick={() => window.dispatchEvent(new Event('toggle-fullscreen'))} 
          title="Full Screen (F)"
        >
          <Maximize2 size={18} />
        </button>
        <button className="nim-pb-btn-small" onClick={handleVolume}>
          {state.muted || state.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <div className="nim-pb-vol-container">
          <div className="nim-pb-vol-bg" ref={volumeRef} onMouseDown={handleVolumeDown}>
            <div className="nim-pb-vol-fill" style={{ width: `${currentVolumePercent}%` }}></div>
            <div className="nim-pb-vol-thumb" style={{ left: `${currentVolumePercent}%` }}></div>
          </div>
          {isEditingVolume ? (
            <input 
              type="number"
              className="nim-pb-vol-input"
              value={volumeInput}
              autoFocus
              onChange={(e) => setVolumeInput(e.target.value)}
              onBlur={() => {
                let val = parseInt(volumeInput, 10);
                if (isNaN(val)) val = currentVolumePercent;
                val = Math.max(0, Math.min(100, val));
                player.setVolume(val / 100);
                if (val > 0 && state.muted) player.unmute();
                setIsEditingVolume(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  let val = parseInt(volumeInput, 10);
                  if (isNaN(val)) val = currentVolumePercent;
                  val = Math.max(0, Math.min(100, val));
                  player.setVolume(val / 100);
                  if (val > 0 && state.muted) player.unmute();
                  setIsEditingVolume(false);
                } else if (e.key === 'Escape') {
                  setIsEditingVolume(false);
                }
              }}
              min={0} max={100}
              style={{ width: '40px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--accent-primary)', color: 'var(--text-primary)', textAlign: 'right', outline: 'none', fontVariantNumeric: 'tabular-nums', fontSize: '0.8rem' }}
            />
          ) : (
            <span 
              className="nim-pb-vol-percent" 
              onClick={() => {
                setVolumeInput(currentVolumePercent.toString());
                setIsEditingVolume(true);
              }}
              style={{ cursor: 'text', width: '40px', textAlign: 'right' }}
              title="Click to edit volume"
            >
              {currentVolumePercent}%
            </span>
          )}
        </div>
      </div>
      
      <DevicesMenu 
        isOpen={showDevices} 
        onClose={() => setShowDevices(false)} 
        activeDeviceId={state.activeDeviceId || null}
        localDeviceId={state.localDeviceId || null}
        player={player}
        state={state}
      />
    </footer>
  );
};
