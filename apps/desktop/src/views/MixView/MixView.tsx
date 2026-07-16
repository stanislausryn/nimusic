import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Pause, Clock, ListMusic, MoreVertical, Heart } from 'lucide-react';
import { api } from '../../api/client';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import './MixView.css';

interface MixViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const MixView: React.FC<MixViewProps> = ({ player, state }) => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { showTrackMenu, showMixMenu } = useAppContextMenu(player);

  const { data: mix, isLoading } = useQuery({
    queryKey: ['mix', id],
    queryFn: async () => {
      const res = await fetch('http://localhost:3000/api/v1/home');
      const data = await res.json();
      return data?.dailyMixes?.find((m: any) => m.id === id) || null;
    },
    initialData: () => {
      const homeData = queryClient.getQueryData<any>(['home']);
      return homeData?.dailyMixes?.find((m: any) => m.id === id);
    },
    enabled: !!id
  });

  if (isLoading) {
    return <div className="nim-content" style={{ padding: '2rem' }}>Loading mix...</div>;
  }

  if (!mix) {
    return <div className="nim-content" style={{ padding: '2rem' }}>Mix not found.</div>;
  }

  const isPlayingContext = state.currentTrack?.context?.type === 'mix' && state.currentTrack?.context?.id === id;
  const isPlayingMix = isPlayingContext && (state.status === 'playing' || state.status === 'buffering');

  const handlePlayAll = () => {
    if (!mix.tracks || mix.tracks.length === 0) return;
    if (isPlayingMix) {
      player.pause();
      return;
    }
    if (isPlayingContext && state.status !== 'playing') {
      player.resume();
      return;
    }
    const mappedTracks: Track[] = mix.tracks.map((t: any) => ({
      id: t.id,
      title: t.title,
      artists: t.artists || ['Unknown Artist'],
      album: 'Unknown Album',
      albumId: t.albumId,
      duration: t.duration,
      filePath: 'dummy',
      context: { type: 'mix', id: id! }
    }));
    player.clearQueue();
    player.addToQueue(mappedTracks);
    player.play(mappedTracks[0]);
  };

  const totalDuration = mix.tracks?.reduce((acc: number, t: any) => acc + (t.duration || 0), 0) || 0;
  const hours = Math.floor(totalDuration / 1000 / 60 / 60);
  const minutes = Math.floor((totalDuration / 1000 / 60) % 60);

  const coverAlbumId = mix.tracks && mix.tracks.length > 0 ? mix.tracks[0].albumId : null;

  return (
    <div className="nim-content mix-view">
      <div className="mix-header">
        <div 
          className="mix-cover"
          style={{
            background: coverAlbumId 
              ? `url(http://localhost:3000/api/v1/artwork/albums/${coverAlbumId}) center/cover`
              : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)',
            position: 'relative'
          }}
        >
          {!coverAlbumId && <ListMusic size={64} color="rgba(255,255,255,0.5)" />}
        </div>
        <div className="mix-info">
          <span className="mix-type">MADE FOR YOU</span>
          <h1 className="mix-title">{mix.title}</h1>
          <p className="mix-desc">{mix.description}</p>
          <div className="mix-meta">
            <span>Nimusic</span>
            <span> • {mix.tracks?.length || 0} songs</span>
            {totalDuration > 0 && <span> • {hours > 0 ? `${hours} hr ` : ''}{minutes} min</span>}
          </div>
        </div>
      </div>

      <div className="mix-actions" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <button className="play-all-btn" onClick={handlePlayAll}>
          {isPlayingMix ? (
            <Pause size={24} fill="currentColor" stroke="none" />
          ) : (
            <Play size={24} fill="currentColor" stroke="none" />
          )}
        </button>
        <button 
          className="artist-icon-btn" 
          onClick={(e) => showMixMenu(e, mix)}
          style={{ 
            color: 'var(--text-secondary)',
            background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.5rem',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
        >
          <MoreVertical size={28} />
        </button>
      </div>

      <div className="track-list-header">
        <div style={{ width: '40px', flexShrink: 0, color: 'var(--text-secondary)' }}>#</div>
        <div style={{ flex: 1.2, minWidth: 0 }}>Title</div>
        <div style={{ flex: 1, minWidth: 0 }}>Album</div>
        <div style={{ width: '120px', flexShrink: 0, textAlign: 'right' }}><Clock size={16} /></div>
      </div>

      <div className="track-list">
        {mix.tracks?.map((track: any, index: number) => (
          <div 
            key={track.id + index} 
            className="track-row"
            onClick={() => {
              const mappedTracks: Track[] = mix.tracks.map((t: any) => ({
                id: t.id,
                title: t.title,
                artists: t.artists || ['Unknown Artist'],
                album: 'Unknown Album',
                albumId: t.albumId,
                duration: t.duration,
                filePath: 'dummy',
                context: { type: 'mix', id: id! }
              }));
              player.clearQueue();
              player.addToQueue(mappedTracks);
              player.play(mappedTracks[index]);
            }}
            onContextMenu={(e) => showTrackMenu(e, track)}
          >
            <div className="col-hash" style={{ width: '40px', flexShrink: 0, textAlign: 'right', paddingRight: '1.5rem', fontVariantNumeric: 'tabular-nums', position: 'relative' }}>
              <span className="track-index">{index + 1}</span>
              <span className="track-play-btn">
                <Play size={16} fill="currentColor" stroke="currentColor" />
              </span>
              {state.currentTrack?.id === track.id && <div className="track-playing-indicator" />}
            </div>
            <div className="col-title" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1.2, minWidth: 0 }}>
              {track.albumId && (
                <div 
                  style={{ 
                    width: '40px', height: '40px', borderRadius: '4px', flexShrink: 0,
                    backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${track.albumId})`,
                    backgroundSize: 'cover', backgroundPosition: 'center'
                  }}
                ></div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                <span className="track-name" style={{ color: state.currentTrack?.id === track.id ? 'var(--accent-primary)' : 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</span>
                <span className="track-artist" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {Array.isArray(track.artists) ? track.artists.join(', ') : 'Unknown Artist'}
                </span>
              </div>
            </div>
            <div className="col-album" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '1rem', color: 'var(--text-secondary)' }}>
              {track.albumTitle || track.album || 'Unknown Album'}
            </div>
            <div className="col-duration" style={{ width: '120px', flexShrink: 0, textAlign: 'right', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button className="nim-icon-btn action-btn"><Heart size={16} /></button>
              <span>
                {Math.floor((track.duration || 0) / 1000 / 60)}:
                {Math.floor(((track.duration || 0) / 1000) % 60).toString().padStart(2, '0')}
              </span>
              <button 
                className="nim-track-menu-btn action-btn"
                style={{ marginLeft: '0.5rem' }}
                onClick={(e) => {
                  e.stopPropagation();
                  showTrackMenu(e, track);
                }}
              >
                <MoreVertical size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
