/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Play, Pause, MoreHorizontal, Heart, Clock, MoreVertical, Disc, Mic2 } from 'lucide-react';
import type { HTML5PlayerEngine, PlaybackState, Track } from '@nimusic/player';
import { api } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { usePlayContext } from '../../hooks/usePlayContext';
import '../LibraryView/LibraryView.css';
import '../PlaylistView/PlaylistView.css';

interface FavoritesViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({ player, state }) => {
  const params = useParams<{ type: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'tracks' | 'albums' | 'artists'>(
    (params.type as 'tracks' | 'albums' | 'artists') || 'tracks'
  );
  
  useEffect(() => {
    if (params.type && ['tracks', 'albums', 'artists'].includes(params.type)) {
      setActiveTab(params.type as any);
    }
  }, [params.type]);

  const handleTabChange = (tab: 'tracks' | 'albums' | 'artists') => {
    setActiveTab(tab);
    navigate(`/favorites/${tab}`);
  };

  const { showTrackMenu, showAlbumMenu, showArtistMenu } = useAppContextMenu(player);
  const { playAlbum, playArtist } = usePlayContext(player, state);

  const tracksQuery = useQuery({
    queryKey: ['favorites', 'tracks_full'],
    queryFn: async () => {
      const userStr = localStorage.getItem('nimusic_desktop_user') || '{}';
      let userId = '';
      try { userId = JSON.parse(userStr).id; } catch(e) {}
      
      try {
        const res = await api.client.get(`/playlists/liked-songs-${userId}`);
        return res.data?.tracks || [];
      } catch (e) {
        return [];
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const albumsQuery = useQuery({
    queryKey: ['favorites', 'albums_full'],
    queryFn: async () => {
      return api.getFavoriteAlbumsFull();
    },
    staleTime: 1000 * 60 * 5,
  });

  const artistsQuery = useQuery({
    queryKey: ['favorites', 'artists_full'],
    queryFn: async () => {
      return api.getFavoriteArtistsFull();
    },
    staleTime: 1000 * 60 * 5,
  });
  
  const formatDuration = (ms: number) => {
    if (!ms) return '0:00';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <>
      <header className="nim-header">
        <h1>Favorites</h1>
        <div className="nim-tabs">
          <button 
            className={`nim-tab ${activeTab === 'tracks' ? 'active' : ''}`}
            onClick={() => handleTabChange('tracks')}
          >
            Tracks
          </button>
          <button 
            className={`nim-tab ${activeTab === 'albums' ? 'active' : ''}`}
            onClick={() => handleTabChange('albums')}
          >
            Albums
          </button>
          <button 
            className={`nim-tab ${activeTab === 'artists' ? 'active' : ''}`}
            onClick={() => handleTabChange('artists')}
          >
            Artists
          </button>
        </div>
      </header>
      <div className="nim-content" style={{ padding: '0 2rem' }}>
        {activeTab === 'tracks' && (
          <div style={{ marginTop: '2rem' }}>
            {tracksQuery.isLoading && <p>Loading favorite tracks...</p>}
            {!tracksQuery.isLoading && (!tracksQuery.data || tracksQuery.data.length === 0) && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '50vh', color: 'var(--text-secondary)' }}>
                <Heart size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                <h3>No favorite tracks yet</h3>
                <p>Songs you like will appear here.</p>
              </div>
            )}
            {tracksQuery.data && tracksQuery.data.length > 0 && (
              <div className="nim-playlist-tracks">
                <table className="nim-tracks-table">
                  <thead>
                  <tr>
                    <th style={{ width: '40px', textAlign: 'center' }}>#</th>
                    <th>Title</th>
                    <th>Album</th>
                    <th style={{ width: '60px', textAlign: 'right' }}><Clock size={16} /></th>
                    <th style={{ width: '60px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {tracksQuery.data.map((track: any, index: number) => {
                    const isPlaying = state.currentTrack?.id === track.id && (state.status === 'playing' || state.status === 'buffering');
                    const mappedTrack: Track = {
                      id: track.id,
                      title: track.title,
                      artists: track.artists,
                      album: track.albumTitle || track.album || 'Unknown Album',
                      albumId: track.albumId,
                      duration: track.duration,
                      filePath: 'dummy'
                    };

                    return (
                      <tr 
                        key={track.id + index}
                        className={state.currentTrack?.id === track.id ? 'active' : ''}
                        onDoubleClick={() => {
                          player.clearQueue();
                          player.addToQueue(tracksQuery.data.map((t: any) => ({
                            id: t.id,
                            title: t.title,
                            artists: t.artists,
                            album: t.albumTitle || t.album || 'Unknown Album',
                            albumId: t.albumId,
                            duration: t.duration,
                            filePath: 'dummy'
                          })));
                          player.play(mappedTrack);
                        }}
                        onContextMenu={(e) => showTrackMenu(e, track)}
                      >
                        <td style={{ textAlign: 'center', color: isPlaying ? 'var(--primary)' : 'inherit' }}>
                          <div className="nim-track-index-col">
                            <span className="nim-track-index">{index + 1}</span>
                            <button 
                              className="nim-track-play-btn"
                              onClick={() => {
                                player.clearQueue();
                                player.addToQueue(tracksQuery.data.map((t: any) => ({
                                  id: t.id, title: t.title, artists: t.artists, album: t.albumTitle || t.album || 'Unknown', albumId: t.albumId, duration: t.duration, filePath: 'dummy'
                                })));
                                player.play(mappedTrack);
                              }}
                            >
                              <Play size={14} fill="currentColor" />
                            </button>
                          </div>
                        </td>
                        <td>
                          <div className="nim-track-title-col">
                            <div 
                              className="nim-track-thumb"
                              style={{ 
                                backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${track.albumId})`,
                                backgroundSize: 'cover'
                              }}
                            ></div>
                            <div className="nim-track-info">
                              <div className="nim-track-title" style={{ color: isPlaying ? 'var(--primary)' : 'var(--text-primary)' }}>
                                {track.title}
                              </div>
                              <div className="nim-track-artist">{track.artists?.join(', ')}</div>
                            </div>
                          </div>
                        </td>
                        <td className="nim-track-album" onClick={() => navigate(`/album/${track.albumId}`)}>{track.albumTitle || track.album || 'Unknown Album'}</td>
                        <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>{formatDuration(track.duration)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button 
                            className="nim-icon-btn nim-track-more-btn"
                            onClick={(e) => showTrackMenu(e, track)}
                          >
                            <MoreVertical size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}
          </div>
        )}

        {activeTab === 'albums' && (
          <div style={{ marginTop: '2rem' }}>
            {albumsQuery.isLoading && <p>Loading favorite albums...</p>}
            {!albumsQuery.isLoading && (!albumsQuery.data || albumsQuery.data.length === 0) && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '50vh', color: 'var(--text-secondary)' }}>
                <Disc size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                <h3>No favorite albums</h3>
                <p>Albums you favorite will appear here.</p>
              </div>
            )}
            {Array.isArray(albumsQuery.data) && albumsQuery.data.length > 0 && (
            <div className="nim-grid">
              {albumsQuery.data.map((album: any) => (
              <div 
                key={album.id} 
                className="nim-grid-card"
                onClick={() => navigate(`/album/${album.id}`)}
                onContextMenu={(e) => showAlbumMenu(e, album)}
              >
                <div className="nim-card-image-wrapper">
                  <div 
                    className="nim-card-image-placeholder"
                    style={{ 
                      backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${album.id})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    }}
                  ></div>
                  <div 
                    className="nim-card-play-overlay"
                    onClick={(e) => {
                      e.stopPropagation();
                      playAlbum.mutate(album.id);
                    }}
                  >
                    {((state.currentTrack?.context?.type === 'album' && state.currentTrack?.context?.id === album.id) || (!state.currentTrack?.context && state.currentTrack?.albumId === album.id)) && (state.status === 'playing' || state.status === 'buffering') ? (
                      <Pause size={24} fill="currentColor" stroke="none" />
                    ) : (
                      <Play size={24} fill="currentColor" stroke="none" />
                    )}
                  </div>
                </div>
                <div className="nim-card-title">{album.title}</div>
                <div className="nim-card-subtitle">{album.artist?.name || album.artistName || 'Unknown Artist'}</div>
                <button 
                  className="nim-card-menu-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    showAlbumMenu(e, album);
                  }}
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
              ))}
            </div>
            )}
          </div>
        )}

        {activeTab === 'artists' && (
          <div style={{ marginTop: '2rem' }}>
            {artistsQuery.isLoading && <p>Loading favorite artists...</p>}
            {!artistsQuery.isLoading && (!artistsQuery.data || artistsQuery.data.length === 0) && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '50vh', color: 'var(--text-secondary)' }}>
                <Mic2 size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                <h3>No favorite artists</h3>
                <p>Artists you favorite will appear here.</p>
              </div>
            )}
            {Array.isArray(artistsQuery.data) && artistsQuery.data.length > 0 && (
            <div className="nim-grid">
              {artistsQuery.data.map((artist: any) => (
              <div 
                key={artist.id} 
                className="nim-grid-card artist-card"
                onClick={() => navigate(`/artist/${artist.id}`)}
                onContextMenu={(e) => showArtistMenu(e, artist)}
              >
                <div className="nim-card-image-wrapper">
                  <div 
                    className="nim-card-image-placeholder rounded-full"
                    style={{ 
                      backgroundImage: `url(http://localhost:3000/api/v1/artwork/artists/${artist.id}?v=2)`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    }}
                  ></div>
                  <div 
                    className="nim-card-play-overlay"
                    onClick={(e) => {
                      e.stopPropagation();
                      playArtist.mutate({ id: artist.id, name: artist.name });
                    }}
                  >
                    {((state.currentTrack?.context?.type === 'artist' && state.currentTrack?.context?.id === artist.id) || (!state.currentTrack?.context && state.currentTrack?.artists?.includes(artist.name))) && (state.status === 'playing' || state.status === 'buffering') ? (
                      <Pause size={24} fill="currentColor" stroke="none" />
                    ) : (
                      <Play size={24} fill="currentColor" stroke="none" />
                    )}
                  </div>
                </div>
                <div className="nim-card-title" style={{ textAlign: 'center' }}>{artist.name}</div>
                <button 
                  className="nim-card-menu-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    showArtistMenu(e, artist);
                  }}
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
              ))}
            </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
