import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Play, Pause, Clock, ListMusic, MoreVertical } from 'lucide-react';
import { api } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import './GenreView.css'; 

interface GenreViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const GenreView: React.FC<GenreViewProps> = ({ player, state }) => {
  const { name } = useParams<{ name: string }>();
  const { showTrackMenu, showGenreMenu } = useAppContextMenu(player);

  const { data: genre, isLoading } = useQuery({
    queryKey: ['genre', name],
    queryFn: async () => {
      const res = await api.client.get(`/genres/${encodeURIComponent(name || '')}`);
      return res.data;
    },
    enabled: !!name
  });

  if (isLoading) {
    return <div className="nim-content" style={{ padding: '2rem' }}>Loading genre...</div>;
  }

  if (!genre) {
    return <div className="nim-content" style={{ padding: '2rem' }}>Genre not found.</div>;
  }

  // A genre is playing if the current track belongs to this genre
  const isPlayingContext = state.currentTrack?.context?.type === 'genre' && state.currentTrack?.context?.id === genre.name;
  const isPlayingGenre = isPlayingContext && (state.status === 'playing' || state.status === 'buffering');

  const handlePlayAll = () => {
    if (!genre.tracks || genre.tracks.length === 0) return;
    if (isPlayingGenre) {
      player.pause();
      return;
    }
    if (isPlayingContext && state.status !== 'playing') {
      player.resume();
      return;
    }
    const mappedTracks: Track[] = genre.tracks.map((t: any) => ({
      id: t.id,
      title: t.title,
      artists: t.artists || ['Unknown Artist'],
      album: t.album || 'Unknown Album',
      albumId: t.albumId,
      duration: t.audioDuration || 0,
      filePath: 'dummy',
      context: { type: 'genre', id: genre.name }
    }));
    player.clearQueue();
    player.addToQueue(mappedTracks);
    player.play(mappedTracks[0]);
  };

  const totalDuration = genre.tracks?.reduce((acc: number, t: any) => acc + (t.audioDuration || 0), 0) || 0;
  const hours = Math.floor(totalDuration / 1000 / 60 / 60);
  const minutes = Math.floor((totalDuration / 1000 / 60) % 60);

  return (
    <div className="nim-content genre-view">
      <div className="genre-header">
        <div 
          className="genre-cover"
          style={{
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)'
          }}
        >
          <ListMusic size={64} color="rgba(255,255,255,0.5)" />
        </div>
        <div className="genre-info">
          <span className="genre-type">GENRE</span>
          <h1 className="genre-title">{genre.name}</h1>
          <p className="genre-desc">{genre.description}</p>
          <div className="genre-meta">
            <span>{genre.tracks?.length || 0} songs</span>
            {totalDuration > 0 && <span> • {hours > 0 ? `${hours} hr ` : ''}{minutes} min</span>}
          </div>
        </div>
      </div>

      <div className="genre-actions" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <button className="play-all-btn" onClick={handlePlayAll}>
          {isPlayingGenre ? (
            <Pause size={24} fill="currentColor" stroke="none" />
          ) : (
            <Play size={24} fill="currentColor" stroke="none" />
          )}
        </button>
        <button 
          className="artist-icon-btn" 
          onClick={(e) => showGenreMenu(e, genre)}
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
        {genre.tracks?.map((track: any, index: number) => (
          <div 
            key={track.id + index} 
            className="track-row"
            onContextMenu={(e) => showTrackMenu(e, track)}
            onDoubleClick={() => {
              const t: Track = {
                id: track.id,
                title: track.title,
                artists: track.artists || ['Unknown Artist'],
                album: track.album || 'Unknown Album',
                albumId: track.albumId,
                duration: track.audioDuration || 0,
                filePath: 'dummy'
              };
              player.addToQueue([t]);
              player.play(t);
            }}
          >
            <div className="col-hash" style={{ width: '40px', flexShrink: 0, textAlign: 'right', paddingRight: '1.5rem', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>
              <span className="track-index">{index + 1}</span>
              <span className="track-play-btn">
                <Play size={16} fill="currentColor" stroke="currentColor" />
              </span>
            </div>
            <div className="col-title" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1.2, minWidth: 0, overflow: 'hidden' }}>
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
                <span className="track-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {(track.artists || ['Unknown Artist']).join(', ')}
                </span>
              </div>
            </div>
            <div className="col-album" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '1rem', color: 'var(--text-secondary)' }}>
              {track.album || 'Unknown Album'}
            </div>
            <div className="col-duration" style={{ width: '120px', flexShrink: 0, textAlign: 'right', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <span>
                {Math.floor((track.audioDuration || 0) / 1000 / 60)}:
                {Math.floor(((track.audioDuration || 0) / 1000) % 60).toString().padStart(2, '0')}
              </span>
              <button 
                className="nim-track-menu-btn"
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
