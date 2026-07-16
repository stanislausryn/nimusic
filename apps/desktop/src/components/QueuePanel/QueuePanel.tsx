/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { X, Play } from 'lucide-react';
import type { HTML5PlayerEngine, PlaybackState, Track } from '@nimusic/player';
import { useNavigateToArtist } from '../../hooks/useNavigateToArtist';
import { useAutoDJ } from '../../hooks/useAutoDJ';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import './QueuePanel.css';

interface QueuePanelProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
  isOpen: boolean;
  onClose: () => void;
}

export const QueuePanel: React.FC<QueuePanelProps> = ({ player, state, isOpen, onClose }) => {
  const navigateToArtist = useNavigateToArtist();
  const { isAutoDJEnabled, toggleAutoDJ } = useAutoDJ(player, state);
  const { showTrackMenu } = useAppContextMenu(player);

  const queue = player.getQueue();
  // Get upcoming tracks (after the current queue index)
  const nextUp = queue.slice(state.queueIndex + 1);

  return (
    <div className={`nim-queue-panel ${isOpen ? 'open' : ''}`}>
      <div className="nim-queue-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <h2>Queue</h2>
          <button 
            className={`autodj-toggle ${isAutoDJEnabled ? 'active' : ''}`}
            onClick={toggleAutoDJ}
            title="Auto DJ: automatically add similar songs when queue ends"
          >
            Auto DJ {isAutoDJEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <button className="nim-queue-close" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <div className="nim-queue-content">
        {state.currentTrack && (
          <div className="nim-queue-section">
            <h3>Now Playing</h3>
            <div 
              className="nim-queue-track active"
              onContextMenu={(e) => showTrackMenu(e, state.currentTrack)}
            >
              <div className="nim-queue-track-cover" style={{
                backgroundImage: state.currentTrack.albumId ? `url(http://localhost:3000/api/v1/artwork/albums/${state.currentTrack.albumId})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}></div>
              <div className="nim-queue-track-info">
                <div className="nim-queue-track-title">{state.currentTrack.title}</div>
                <div className="nim-queue-track-artist">
                  {Array.isArray(state.currentTrack.artists) ? state.currentTrack.artists.map((artist: string, idx: number) => (
                    <React.Fragment key={idx}>
                      <span 
                        className="clickable-name"
                        onClick={(e) => { e.stopPropagation(); onClose(); navigateToArtist(artist); }}
                      >
                        {artist}
                      </span>
                      {idx < state.currentTrack!.artists.length - 1 && ', '}
                    </React.Fragment>
                  )) : (typeof state.currentTrack.artists === 'string' ? state.currentTrack.artists : 'Unknown Artist')}
                </div>
              </div>
              <div className="nim-queue-track-icon">
                <Play size={16} fill="currentColor" />
              </div>
            </div>
          </div>
        )}

        <div className="nim-queue-section">
          <h3>Next Up</h3>
          {nextUp.length === 0 ? (
            <div className="nim-queue-empty">Queue is empty</div>
          ) : (
            <div className="nim-queue-list">
              {nextUp.map((track: Track, idx: number) => (
                <div 
                  key={`${track.id}-${idx}`} 
                  className="nim-queue-track"
                  onClick={() => {
                    player.playIndex(state.queueIndex + 1 + idx);
                  }}
                  onContextMenu={(e) => showTrackMenu(e, track)}
                >
                  <div className="nim-queue-track-cover" style={{
                    backgroundImage: track.albumId ? `url(http://localhost:3000/api/v1/artwork/albums/${track.albumId})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }}></div>
                  <div className="nim-queue-track-info">
                    <div className="nim-queue-track-title">{track.title}</div>
                    <div className="nim-queue-track-artist">
                      {Array.isArray(track.artists) ? track.artists.map((artist: string, i: number) => (
                        <React.Fragment key={i}>
                          <span 
                            className="clickable-name"
                            onClick={(e) => { e.stopPropagation(); onClose(); navigateToArtist(artist); }}
                          >
                            {artist}
                          </span>
                          {i < track.artists.length - 1 && ', '}
                        </React.Fragment>
                      )) : (typeof track.artists === 'string' ? track.artists : 'Unknown Artist')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
