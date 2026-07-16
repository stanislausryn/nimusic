/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Play, Pause, ArrowLeft, MoreVertical, MoreHorizontal } from 'lucide-react';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import { useLocalFiles } from '../../hooks/useLocalFiles';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { invoke } from '@tauri-apps/api/core';
import { LocalAlbumData } from '../../services/localFilesDB';
import '../AlbumDetailView/AlbumDetailView.css';

interface LocalAlbumViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const LocalAlbumView: React.FC<LocalAlbumViewProps> = ({ player, state }) => {
  const { albumKey } = useParams<{ albumKey: string }>();
  const navigate = useNavigate();
  const { getAlbumTracks } = useLocalFiles();
  const { showLocalTrackMenu, showLocalAlbumMenu } = useAppContextMenu(player);
  
  const [album, setAlbum] = useState<LocalAlbumData | null>(null);
  const [coverArt, setCoverArt] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadAlbum = async () => {
      if (!albumKey) return;
      setIsLoading(true);
      try {
        const decodedKey = decodeURIComponent(albumKey);
        const data = await getAlbumTracks(decodedKey);
        setAlbum(data);
        
        if (data?.coverArtPath) {
          const b64 = await invoke<string>('read_cover_art', { path: data.coverArtPath });
          setCoverArt(b64);
        }
      } catch (e) {
        console.error('Failed to load local album', e);
      } finally {
        setIsLoading(false);
      }
    };
    loadAlbum();
  }, [albumKey, getAlbumTracks]);

  if (isLoading) return <div className="nim-content mt-8">Loading album details...</div>;
  if (!album) return <div className="nim-content mt-8">Failed to load local album.</div>;

  const isPlayingContext = state.currentTrack?.context?.type === 'local-album' && state.currentTrack?.context?.id === album.albumKey;
  const isPlayingNoContext = !state.currentTrack?.context && state.currentTrack?.albumId === album.albumKey;
  const isPlayingAlbum = (isPlayingContext || isPlayingNoContext) && (state.status === 'playing' || state.status === 'buffering');

  const mappedTracks: Track[] = album.tracks.map((t: any) => ({
    id: btoa(encodeURIComponent(t.filePath)),
    title: t.title,
    artists: t.artists,
    album: album.title,
    albumId: album.albumKey,
    duration: t.durationMs,
    filePath: t.filePath,
    coverArtBase64: coverArt,
    context: { type: 'local-album', id: album.albumKey }
  }));

  const handlePlayAll = () => {
    if (album.tracks.length === 0) return;
    if (isPlayingAlbum) {
      player.pause();
      return;
    }
    if ((isPlayingContext || isPlayingNoContext) && state.status !== 'playing') {
      player.resume();
      return;
    }
    
    player.clearQueue();
    player.addToQueue(mappedTracks);
    player.play(mappedTracks[0]);
  };

  return (
    <>
      <header className="nim-header album-header">
        <button className="nim-back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={24} />
        </button>
        <div className="album-header-content">
          <div className="album-cover-large" style={{ 
            backgroundImage: coverArt ? `url(${coverArt})` : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
          </div>
          <div className="album-info">
            <h2>Local Album</h2>
            <h1>{album.title}</h1>
            <p>
              <span 
                style={{ fontWeight: 600, color: 'var(--text-primary)' }}
              >
                {album.artistName || 'Unknown Artist'}
              </span> 
              {' • '}
              {album.year || 'Unknown Year'} • {album.tracks?.length || 0} songs
            </p>
          </div>
        </div>
      </header>

      <div className="nim-content">
        <div className="album-actions">
          <button className="nim-play-all-btn" onClick={handlePlayAll}>
            {isPlayingAlbum ? (
              <Pause size={24} fill="currentColor" stroke="none" className="play-icon" />
            ) : (
              <Play size={24} fill="currentColor" stroke="none" className="play-icon" />
            )}
          </button>
          <button 
            className="artist-icon-btn" 
            onClick={(e) => showLocalAlbumMenu(e, { ...album, coverArtBase64: coverArt })}
            style={{ 
              color: 'var(--text-secondary)',
              background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.5rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            <MoreHorizontal size={28} />
          </button>
        </div>

        <div className="track-list">
          <div className="track-list-header">
            <div className="col-hash">#</div>
            <div className="col-title">Title</div>
            <div className="col-duration">⏱</div>
            <div className="col-actions"></div>
          </div>
          {album.tracks.map((track: any, idx: number) => (
            <div 
              key={track.filePath} 
              className="track-row"
              onClick={() => {
                const t = mappedTracks[idx] as Track;
                player.addToQueue([t]);
                player.play(t);
              }}
              onContextMenu={(e) => showLocalTrackMenu(e, mappedTracks[idx])}
            >
              <div className="col-hash">
                <span className="track-index">{track.trackNumber || idx + 1}</span>
                <span className="track-play-btn">
                  <Play size={16} fill="currentColor" stroke="currentColor" />
                </span>
              </div>
              <div className="col-title">
                <span className="track-name">{track.title}</span>
              </div>
              <div className="col-duration">
                {Math.floor((track.durationMs || 0) / 1000 / 60)}:
                {Math.floor(((track.durationMs || 0) / 1000) % 60).toString().padStart(2, '0')}
              </div>
              <div className="col-actions">
                <button 
                  className="nim-track-menu-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    showLocalTrackMenu(e, mappedTracks[idx]);
                  }}
                >
                  <MoreVertical size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};
