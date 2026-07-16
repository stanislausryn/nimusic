import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Pause, MoreHorizontal, MoreVertical, Heart } from 'lucide-react';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { usePlayContext } from '../../hooks/usePlayContext';
import { api } from '../../api/client';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useNavigateToArtist } from '../../hooks/useNavigateToArtist';
import { useState, useRef, useEffect, useCallback } from 'react';
import './HomeView.css';

interface HomeViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

const GENRE_COLORS = [
  '#E11D48', '#C026D3', '#7C3AED', '#2563EB', '#059669', '#D97706', '#DC2626'
];

export const HomeView: React.FC<HomeViewProps> = ({ player, state }) => {
  const navigate = useNavigate();
  const { showTrackMenu, showAlbumMenu, showMixMenu, showGenreMenu } = useAppContextMenu(player);
  const { playAlbum, playGenre } = usePlayContext(player, state);
  const queryClient = useQueryClient();
  const navigateToArtist = useNavigateToArtist();

  const [mixesRef] = useAutoAnimate<HTMLDivElement>();
  const [recentlyPlayedRef] = useAutoAnimate<HTMLDivElement>();
  const [exploreRef] = useAutoAnimate<HTMLDivElement>();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  
  const [visibleGenres, setVisibleGenres] = useState(15);

  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
    if (scrollWidth - scrollLeft - clientWidth < 100) {
      setVisibleGenres(prev => prev + 15);
    }
  }, []);

  const { data: favorites } = useQuery({
    queryKey: ['favorites'],
    queryFn: async () => api.getFavorites()
  });
  const { data: favoriteAlbums } = useQuery({
    queryKey: ['favorite_albums'],
    queryFn: async () => api.getFavoriteAlbums()
  });

  const favoriteSet = new Set(favorites || []);
  const favoriteAlbumsSet = new Set(favoriteAlbums || []);

  const toggleFavorite = useMutation({
    mutationFn: async ({ trackId, isFavorite }: { trackId: string, isFavorite: boolean }) => {
      await api.toggleFavorite(trackId, isFavorite);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    }
  });

  const toggleFavoriteAlbum = useMutation({
    mutationFn: async ({ albumId, isFavorite }: { albumId: string, isFavorite: boolean }) => {
      await api.toggleFavoriteAlbum(albumId, isFavorite);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite_albums'] });
    }
  });

  const { data: homeData, isLoading } = useQuery({
    queryKey: ['home'],
    queryFn: async () => {
      const res = await fetch('http://localhost:3000/api/v1/home');
      return res.json();
    }
  });

  const handlePlayRandomMix = async () => {
    try {
      // Fetch fresh random tracks each time
      const res = await fetch('http://localhost:3000/api/v1/home');
      const data = await res.json();
      const mix = data?.randomMix;
      if (!mix?.length) return;
      
      // Shuffle the array client-side for extra randomness
      const shuffled = [...mix].sort(() => Math.random() - 0.5);
      
      const mappedTracks: Track[] = shuffled.map((t: any) => ({
        id: t.id,
        title: t.title,
        album: t.album,
        artists: t.artists,
        albumId: t.albumId,
        duration: t.duration || 0,
        filePath: 'dummy'
      }));

      player.clearQueue();
      player.addToQueue(mappedTracks);
      player.play(mappedTracks[0]);
    } catch (err) {
      console.error('Failed to fetch random mix', err);
    }
  };

  if (isLoading || !homeData) return <div className="nim-content mt-8">Loading...</div>;

  return (
    <div className="nim-content home-container pb-32">
      
      {/* Hero Banner */}
      {homeData.featuredAlbum && (
        <div 
          className="hero-banner"
          style={{ 
            backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${homeData.featuredAlbum.id})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center'
          }}
        >
          <div className="hero-content" style={{ cursor: 'pointer' }} onClick={() => navigate(`/album/${homeData.featuredAlbum.id}`)}>
            <div 
              className="hero-image"
              style={{ 
                backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${homeData.featuredAlbum.id})`
              }}
            >
              <div 
                className="nim-card-play-overlay hero-play-overlay"
                onClick={(e) => {
                  e.stopPropagation();
                  playAlbum.mutate(homeData.featuredAlbum.id);
                }}
              >
                {((state.currentTrack?.context?.type === 'album' && state.currentTrack?.context?.id === homeData.featuredAlbum.id) || (!state.currentTrack?.context && state.currentTrack?.albumId === homeData.featuredAlbum.id)) && (state.status === 'playing' || state.status === 'buffering') ? (
                  <Pause size={32} fill="currentColor" stroke="none" />
                ) : (
                  <Play size={32} fill="currentColor" stroke="none" />
                )}
              </div>
            </div>
            <div className="hero-text">
              <h1 className="hero-title">{homeData.featuredAlbum.title}</h1>
              <div className="hero-subtitle">
                {homeData.featuredAlbum.artistName} • {homeData.featuredAlbum.year || 'Unknown Year'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Genres */}
      {homeData.genres?.length > 0 && (
        <section className="home-section">
          <div className="section-header">
            <h2>Genres</h2>
            <span className="view-more">View more</span>
          </div>
          <div 
            className="genres-grid" 
            ref={scrollContainerRef}
            onScroll={handleScroll}
          >
            <div 
              className="genre-card track-mix-card"
              style={{ borderLeftColor: '#ffffff', background: 'linear-gradient(135deg, var(--accent-primary) 0%, #111 100%)', cursor: 'pointer' }}
              onClick={handlePlayRandomMix}
            >
              Track Mix
            </div>
            {homeData.genres.filter((g: any) => {
              const name = typeof g === 'string' ? g : (g && g.genre ? g.genre : '');
              return name && typeof name === 'string' && name.trim() !== '';
            }).slice(0, visibleGenres).map((g: any, idx: number) => {
              const genreName = typeof g === 'string' ? g : (g && g.genre ? g.genre : '');
              return (
              <div 
                key={genreName} 
                className="genre-card"
                style={{ borderLeftColor: GENRE_COLORS[idx % GENRE_COLORS.length], cursor: 'pointer' }}
                onClick={() => navigate(`/genre/${encodeURIComponent(genreName)}`)}
                onContextMenu={(e) => showGenreMenu(e, genreName)}
              >
                {genreName}
                <div 
                  className="nim-card-play-overlay orange-overlay"
                  onClick={(e) => {
                    e.stopPropagation();
                    playGenre.mutate(genreName);
                  }}
                >
                  {state.currentTrack?.context?.type === 'genre' && state.currentTrack?.context?.id === genreName && (state.status === 'playing' || state.status === 'buffering') ? (
                    <Pause size={24} fill="currentColor" stroke="none" />
                  ) : (
                    <Play size={24} fill="currentColor" stroke="none" />
                  )}
                </div>
                <button 
                  className="nim-card-menu-btn"
                  style={{ top: '0.5rem', right: '0.5rem', bottom: 'auto' }}
                  onClick={(e) => showGenreMenu(e, genreName)}
                >
                  <MoreVertical size={16} />
                </button>
              </div>
            )})}
          </div>
        </section>
      )}

      {/* Most Played Tracks */}
      {homeData.mostPlayedTracks?.length > 0 && (
        <section className="home-section">
          <div className="section-header">
            <h2>Most Played</h2>
            <span className="view-more">View more</span>
          </div>
          <div className="track-list">
            {homeData.mostPlayedTracks.map((track: any, index: number) => (
              <div 
                key={track.id} 
                className="track-row"
                onClick={() => {
                  const t: Track = { ...track, filePath: 'dummy' };
                  player.addToQueue([t]);
                  player.play(t);
                }}
                onContextMenu={(e) => showTrackMenu(e, track)}
              >
                <div className="col-hash" style={{ width: '40px', color: 'var(--text-secondary)' }}>
                  <span className="track-index">{index + 1}</span>
                  <span className="track-play-btn">
                    <Play size={16} fill="currentColor" stroke="currentColor" />
                  </span>
                </div>
                <div className="col-title" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 }}>
                  {track.albumId && (
                    <div 
                      style={{ 
                        width: '40px', height: '40px', borderRadius: '4px', flexShrink: 0,
                        backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${track.albumId})`,
                        backgroundSize: 'cover', backgroundPosition: 'center'
                      }}
                    ></div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span className="track-name">{track.title}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {Array.isArray(track.artists) ? track.artists.map((artist: string, idx: number) => (
                        <React.Fragment key={idx}>
                          <span 
                            className="clickable-name"
                            onClick={(e) => { e.stopPropagation(); navigateToArtist(artist); }}
                          >
                            {artist}
                          </span>
                          {idx < track.artists.length - 1 && ', '}
                        </React.Fragment>
                      )) : (typeof track.artists === 'string' ? track.artists : 'Unknown Artist')}
                    </span>
                  </div>
                </div>
                <div className="col-duration" style={{ width: '120px', textAlign: 'right', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', marginRight: '8px' }} title="Play Count">
                    {track.playCount > 0 ? `${track.playCount} plays` : ''}
                  </span>
                  <span>
                    {Math.floor((track.duration || 0) / 1000 / 60)}:
                    {Math.floor(((track.duration || 0) / 1000) % 60).toString().padStart(2, '0')}
                  </span>
                  <button 
                    className="nim-track-menu-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite.mutate({ trackId: track.id, isFavorite: !favoriteSet.has(track.id) });
                    }}
                    style={{ marginRight: '8px' }}
                  >
                    <Heart size={16} fill={favoriteSet.has(track.id) ? 'currentColor' : 'none'} />
                  </button>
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
        </section>
      )}

      {/* Daily Mixes */}
      {homeData.dailyMixes?.length > 0 && (
        <section className="home-section">
          <div className="section-header">
            <h2>Made For You</h2>
            <span className="view-more">View more</span>
          </div>
          <div className="nim-grid" ref={mixesRef}>
            {homeData.dailyMixes.map((mix: any) => (
              <div 
                key={mix.id} 
                className="nim-grid-card"
                onClick={() => navigate(`/mix/${mix.id}`)}
                onContextMenu={(e) => showMixMenu(e, mix)}
              >
                <div className="nim-card-image-wrapper">
                  <div 
                    className="nim-card-image-placeholder"
                    style={
                      mix.tracks && mix.tracks.length > 0 && mix.tracks[0].albumId
                        ? {
                            backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${mix.tracks[0].albumId})`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center'
                          }
                        : { background: 'linear-gradient(135deg, var(--accent-primary) 0%, #111 100%)' }
                    }
                  >
                    {(!mix.tracks || mix.tracks.length === 0 || !mix.tracks[0].albumId) && (
                      <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{mix.title}</span>
                    )}
                  </div>
                  <div 
                    className="nim-card-play-overlay"
                    onClick={(e) => {
                      e.stopPropagation();
                      const mappedTracks: Track[] = mix.tracks.map((t: any) => ({ ...t, filePath: 'dummy', context: { type: 'mix', id: mix.id } }));
                      player.clearQueue();
                      player.addToQueue(mappedTracks);
                      player.play(mappedTracks[0]);
                    }}
                  >
                    {state.currentTrack?.context?.type === 'mix' && state.currentTrack?.context?.id === mix.id && (state.status === 'playing' || state.status === 'buffering') ? (
                      <Pause size={24} fill="currentColor" stroke="none" />
                    ) : (
                      <Play size={24} fill="currentColor" stroke="none" />
                    )}
                  </div>
                  <button 
                    className="nim-card-menu-btn"
                    style={{ top: '0.5rem', right: '0.5rem', bottom: 'auto' }}
                    onClick={(e) => showMixMenu(e, mix)}
                  >
                    <MoreVertical size={16} />
                  </button>
                </div>
                <div className="nim-card-title">{mix.title}</div>
                <div className="nim-card-subtitle">{mix.description}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Explore from your library (Albums) */}
      {homeData.exploreAlbums?.length > 0 && (
        <section className="home-section">
          <div className="section-header">
            <h2>Explore from your library</h2>
            <span className="view-more">View more</span>
          </div>
          <div className="nim-grid" ref={exploreRef}>
            {homeData.exploreAlbums.map((album: any) => (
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
                <div className="nim-card-subtitle" style={{ marginTop: '0.25rem' }}>
                  <span 
                    className="clickable-name" 
                    onClick={(e) => { e.stopPropagation(); navigateToArtist(album.artistName || 'Unknown Artist'); }}
                  >
                    {album.artistName || 'Unknown Artist'}
                  </span>
                </div>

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

    </div>
  );
};
