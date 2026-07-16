/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Pause, ArrowLeft, MoreVertical, Heart, MoreHorizontal } from 'lucide-react';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import { api } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { useNavigateToArtist } from '../../hooks/useNavigateToArtist';
import './AlbumDetailView.css';

interface AlbumDetailViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const AlbumDetailView: React.FC<AlbumDetailViewProps> = ({ player, state }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showTrackMenu, showAlbumMenu } = useAppContextMenu(player);
  const queryClient = useQueryClient();
  const navigateToArtist = useNavigateToArtist();

  const { data: album, isLoading, error } = useQuery({
    queryKey: ['album', id],
    queryFn: () => api.getAlbum(id!),
    enabled: !!id,
  });

  const { data: favoriteAlbums } = useQuery({
    queryKey: ['favorite_albums'],
    queryFn: async () => api.getFavoriteAlbums()
  });

  const isFavorite = favoriteAlbums?.includes(album?.id);
  const toggleFavorite = useMutation({
    mutationFn: async () => {
      if (album?.id) {
        await api.toggleFavoriteAlbum(album.id, !isFavorite);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite_albums'] });
    }
  });

  if (isLoading) return <div className="nim-content mt-8">Loading album details...</div>;
  if (error || !album) return <div className="nim-content mt-8">Failed to load album.</div>;

  const isPlayingContext = state.currentTrack?.context?.type === 'album' && state.currentTrack?.context?.id === album?.id;
  const isPlayingNoContext = !state.currentTrack?.context && state.currentTrack?.albumId === album?.id;
  const isPlayingAlbum = (isPlayingContext || isPlayingNoContext) && (state.status === 'playing' || state.status === 'buffering');

  const handlePlayAll = () => {
    if (!album.tracks || album.tracks.length === 0) return;
    if (isPlayingAlbum) {
      player.pause();
      return;
    }
    if ((isPlayingContext || isPlayingNoContext) && state.status !== 'playing') {
      player.resume();
      return;
    }
    const mappedTracks: Track[] = album.tracks.map((t: any) => ({
      id: t.id,
      title: t.title,
      artists: Array.isArray(t.artists) ? t.artists : [album.artistName || 'Unknown Artist'],
      album: album.title,
      albumId: album.id,
      duration: t.audioDuration || 0, // already in ms
      filePath: 'dummy',
      context: { type: 'album', id: album.id }
    }));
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
            backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${album.id})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center'
          }}></div>
          <div className="album-info">
            <h2>Album</h2>
            <h1>{album.title}</h1>
            <p>
              <span 
                className="clickable-name"
                style={{ fontWeight: 600, color: 'var(--text-primary)' }}
                onClick={() => navigateToArtist(album.artistName || 'Unknown Artist')}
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
            onClick={() => toggleFavorite.mutate()} 
            style={{ 
              color: isFavorite ? 'var(--accent-primary)' : 'var(--text-secondary)',
              background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.5rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            <Heart size={28} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button 
            className="artist-icon-btn" 
            onClick={(e) => showAlbumMenu(e, album)}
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
          {album.tracks?.map((track: any, idx: number) => (
            <div 
              key={track.id} 
              className="track-row"
              onClick={() => {
                const t: Track = { ...track, albumId: album.id, album: album.title, filePath: 'dummy' };
                player.addToQueue([t]);
                player.play(t);
              }}
              onContextMenu={(e) => showTrackMenu(e, { ...track, albumId: album.id, album: album.title })}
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
                {Math.floor((track.audioDuration || 0) / 1000 / 60)}:
                {Math.floor(((track.audioDuration || 0) / 1000) % 60).toString().padStart(2, '0')}
              </div>
              <div className="col-actions">
                <button 
                  className="nim-track-menu-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    showTrackMenu(e, { ...track, albumId: album.id, album: album.title });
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
