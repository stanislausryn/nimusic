import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Pause, Heart, MoreHorizontal, SkipForward, Forward, Clock, MoreVertical } from 'lucide-react';
import { open } from '@tauri-apps/plugin-shell';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import { api } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { usePlayContext } from '../../hooks/usePlayContext';
import './ArtistDetailView.css';

interface ArtistDetailViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const ArtistDetailView: React.FC<ArtistDetailViewProps> = ({ player, state }) => {
  const { id, tab } = useParams<{ id: string, tab: string }>();
  const navigate = useNavigate();
  const { showAlbumMenu, showArtistMenu, showTrackMenu } = useAppContextMenu(player);
  const { playAlbum } = usePlayContext(player, state);
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = React.useState<'discography' | 'tracks' | 'radio'>(
    (tab as 'discography' | 'tracks' | 'radio') || 'discography'
  );

  React.useEffect(() => {
    if (tab && ['discography', 'tracks', 'radio'].includes(tab)) {
      setActiveTab(tab as any);
    }
  }, [tab]);

  const handleTabChange = (newTab: 'discography' | 'tracks' | 'radio') => {
    setActiveTab(newTab);
    navigate(`/artist/${id}/${newTab}`, { replace: true });
  };

  const { data: artist, isLoading, error } = useQuery({
    queryKey: ['artist', id],
    queryFn: () => api.getArtist(id!),
    enabled: !!id,
  });

  const { data: favoriteArtists } = useQuery({
    queryKey: ['favorite_artists'],
    queryFn: async () => api.getFavoriteArtists()
  });

  const isFavorite = favoriteArtists?.includes(artist?.id);
  const toggleFavorite = useMutation({
    mutationFn: async () => {
      if (artist?.id) {
        await api.toggleFavoriteArtist(artist.id, !isFavorite);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite_artists'] });
    }
  });

  if (isLoading) return <div className="nim-content mt-8">Loading artist details...</div>;
  if (error || !artist) return <div className="nim-content mt-8">Failed to load artist.</div>;

  const imageUrl = `http://localhost:3000/api/v1/artwork/artists/${artist.id}?v=2`;

  const isPlayingContext = state.currentTrack?.context?.type === 'artist' && state.currentTrack?.context?.id === artist?.id;
  const isPlayingNoContext = !state.currentTrack?.context && state.currentTrack?.artists?.includes(artist?.name);
  const isPlayingArtist = (isPlayingContext || isPlayingNoContext) && (state.status === 'playing' || state.status === 'buffering');

  const getMappedTracks = () => {
    return (artist?.tracks || []).map((t: any) => ({
      id: t.id,
      title: t.title,
      artists: Array.isArray(t.artists) ? t.artists : [artist.name],
      album: t.album || 'Unknown Album',
      albumId: t.albumId,
      duration: t.audioDuration || t.duration || 0,
      filePath: 'dummy',
      context: { type: 'artist', id: artist.id }
    }));
  };

  const handlePlayArtist = () => {
    if (!artist.tracks?.length) return;
    if (isPlayingArtist) {
      player.pause();
      return;
    }
    if ((isPlayingContext || isPlayingNoContext) && state.status !== 'playing') {
      player.resume();
      return;
    }
    const mappedTracks = getMappedTracks();
    player.clearQueue();
    player.addToQueue(mappedTracks);
    player.play(mappedTracks[0]);
  };

  const handlePlayNext = () => {
    if (!artist.tracks?.length) return;
    player.playNext(getMappedTracks());
  };

  const handlePlayLast = () => {
    if (!artist.tracks?.length) return;
    player.addToQueue(getMappedTracks());
  };
  
  const handlePlayRadio = () => {
    if (!artist.tracks?.length) return;
    const mappedTracks = getMappedTracks();
    const shuffled = [...mappedTracks].sort(() => Math.random() - 0.5);
    player.clearQueue();
    player.addToQueue(shuffled);
    player.play(shuffled[0]);
  };

  const formatDuration = (ms: number) => {
    if (!ms) return '0:00';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="artist-page">
      <header className="artist-header">
        <div 
          className="artist-header-bg"
          style={{ backgroundImage: `url(${imageUrl})` }}
        />
        
        <div className="artist-header-content">
          <div 
            className="artist-avatar-square"
            style={{ 
              backgroundImage: `url(${imageUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          ></div>
          <div className="artist-info">
            <h2>Album Artist</h2>
            <h1>{artist.name}</h1>
            <div className="artist-stats">
              {artist.albums?.length || 0} albums • {artist.tracks?.length || 0} tracks
            </div>
            
            <div className="artist-actions">
              <button className="artist-pill-btn" onClick={handlePlayArtist}>
                {isPlayingArtist ? (
                  <><Pause fill="currentColor" stroke="none" size={16} /> Pause</>
                ) : (
                  <><Play fill="currentColor" stroke="none" size={16} /> Play</>
                )}
              </button>
              <button className="artist-pill-btn" onClick={handlePlayNext}>
                <SkipForward size={16} /> Next
              </button>
              <button className="artist-pill-btn" onClick={handlePlayLast}>
                <Forward size={16} /> Last
              </button>
              
              <div style={{ flex: 1 }}></div>
              
              <button className="artist-icon-btn" onClick={() => toggleFavorite.mutate()} style={{ color: isFavorite ? 'var(--accent-primary)' : 'inherit' }}>
                <Heart size={20} fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
              <button className="artist-icon-btn" onClick={(e) => showArtistMenu(e, artist)}>
                <MoreHorizontal size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="nim-content" style={{ zIndex: 1, position: 'relative' }}>
        
        <div className="artist-nav">
          <div className={`artist-nav-item ${activeTab === 'discography' ? 'active' : ''}`} onClick={() => handleTabChange('discography')}>VIEW DISCOGRAPHY</div>
          <div className={`artist-nav-item ${activeTab === 'tracks' ? 'active' : ''}`} onClick={() => handleTabChange('tracks')}>VIEW ALL TRACKS</div>
          <div className={`artist-nav-item ${activeTab === 'radio' ? 'active' : ''}`} onClick={() => handleTabChange('radio')}>ARTIST RADIO</div>
        </div>

        <div className="artist-external-links" style={{ marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem' }}>External Links</h3>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button onClick={() => open(`https://www.last.fm/music/${encodeURIComponent(artist.name)}`)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white', textDecoration: 'none', background: '#D90000', padding: '0.25rem 0.75rem', borderRadius: '1rem', fontSize: '0.8rem', fontWeight: 'bold', border: 'none' }}>
              Last.fm
            </button>
            <button onClick={() => open(`https://open.spotify.com/search/${encodeURIComponent(artist.name)}/artists`)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white', textDecoration: 'none', background: '#1DB954', padding: '0.25rem 0.75rem', borderRadius: '1rem', fontSize: '0.8rem', fontWeight: 'bold', border: 'none' }}>
              Spotify
            </button>
          </div>
        </div>

        <div className="artist-about-section" style={{ marginBottom: '3rem' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>About {artist.name}</h2>
          <div style={{ color: 'var(--text-secondary)', lineHeight: '1.5', maxWidth: '800px', whiteSpace: 'pre-wrap' }}>
            {artist.description ? artist.description : `No biography available for ${artist.name}.`}
          </div>
        </div>

        {activeTab === 'discography' && artist.albums?.length > 0 && (
          <section className="artist-section mt-6">
            <h2 className="section-title">Albums</h2>
            <div className="nim-grid">
              {artist.albums.map((album: any) => (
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
                  <div className="nim-card-subtitle">{album.year || 'Unknown Year'}</div>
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
          </section>
        )}

        {activeTab === 'tracks' && artist.tracks?.length > 0 && (
          <div className="nim-playlist-tracks" style={{ marginTop: '2rem' }}>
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
                {artist.tracks.map((track: any, index: number) => {
                  const isPlaying = state.currentTrack?.id === track.id && (state.status === 'playing' || state.status === 'buffering');
                  return (
                    <tr 
                      key={track.id + index}
                      className={state.currentTrack?.id === track.id ? 'active' : ''}
                      onDoubleClick={() => {
                        const mappedTracks = getMappedTracks();
                        player.clearQueue();
                        player.addToQueue(mappedTracks);
                        player.play(mappedTracks[index]);
                      }}
                      onContextMenu={(e) => showTrackMenu(e, track)}
                    >
                      <td style={{ textAlign: 'center', color: isPlaying ? 'var(--primary)' : 'inherit' }}>
                        <div className="nim-track-index-col">
                          <span className="nim-track-index">{index + 1}</span>
                          <button 
                            className="nim-track-play-btn"
                            onClick={() => {
                              const mappedTracks = getMappedTracks();
                              player.clearQueue();
                              player.addToQueue(mappedTracks);
                              player.play(mappedTracks[index]);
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
                            <div className="nim-track-artist">{track.artists?.join(', ') || artist.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="nim-track-album" onClick={() => navigate(`/album/${track.albumId}`)}>{track.album || 'Unknown Album'}</td>
                      <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>{formatDuration(track.audioDuration || track.duration)}</td>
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

        {activeTab === 'radio' && (
          <div className="artist-about" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
            <h2 style={{ fontSize: '2rem', marginBottom: '1rem' }}>{artist.name} Radio</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>A continuous mix of tracks by {artist.name} and similar artists.</p>
            <button className="play-mix-btn" style={{ margin: '0 auto' }} onClick={handlePlayRadio}>
              <Play size={20} fill="currentColor" /> Start Radio
            </button>
          </div>
        )}



      </div>
    </div>
  );
};
