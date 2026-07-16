/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, Play, Pause, Heart, Plus, ListPlus, MoreVertical, MoreHorizontal } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import { api } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { usePlayContext } from '../../hooks/usePlayContext';
import { useNavigateToArtist } from '../../hooks/useNavigateToArtist';
import './SearchView.css';

interface SearchViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const SearchView: React.FC<SearchViewProps> = ({ player, state }) => {
  const location = useLocation();
  const [query, setQuery] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('q') || '';
  });
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { showTrackMenu, showAlbumMenu, showArtistMenu } = useAppContextMenu(player);
  const { playAlbum, playArtist } = usePlayContext(player, state);
  const queryClient = useQueryClient();
  const navigateToArtist = useNavigateToArtist();

  const { data: favorites } = useQuery({
    queryKey: ['favorites'],
    queryFn: async () => api.getFavorites()
  });
  const { data: favoriteAlbums } = useQuery({
    queryKey: ['favorite_albums'],
    queryFn: async () => api.getFavoriteAlbums()
  });
  const { data: favoriteArtists } = useQuery({
    queryKey: ['favorite_artists'],
    queryFn: async () => api.getFavoriteArtists()
  });

  const favoriteSet = new Set(favorites || []);
  const favoriteAlbumsSet = new Set(favoriteAlbums || []);
  const favoriteArtistsSet = new Set(favoriteArtists || []);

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

  const toggleFavoriteArtist = useMutation({
    mutationFn: async ({ artistId, isFavorite }: { artistId: string, isFavorite: boolean }) => {
      await api.toggleFavoriteArtist(artistId, isFavorite);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite_artists'] });
    }
  });

  // Debounce the search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 500);
    return () => clearTimeout(timer);
  }, [query]);

  // Update query if URL search params change
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q');
    if (q !== null && q !== query) {
      setQuery(q);
    }
  }, [location.search]);

  // Fetch results when debounced query changes
  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setResults(null);
      return;
    }
    
    setLoading(true);
    api.search(debouncedQuery)
      .then(data => setResults(data))
      .catch(err => console.error('Search failed', err))
      .finally(() => setLoading(false));
  }, [debouncedQuery]);

  const handlePlayTrack = (track: any) => {
    const mappedTrack: Track = {
      id: track.id,
      title: track.title,
      artists: Array.isArray(track.artists) ? track.artists : ['Unknown Artist'],
      album: track.albumTitle || 'Unknown Album',
      albumId: track.albumId,
      duration: track.audioDuration || 0,
      filePath: 'dummy'
    };
    player.clearQueue();
    player.addToQueue([mappedTrack]);
    player.play(mappedTrack);
  };

  const handleQueueTrack = (e: React.MouseEvent, track: any) => {
    e.stopPropagation();
    const mappedTrack: Track = {
      id: track.id,
      title: track.title,
      artists: Array.isArray(track.artists) ? track.artists : ['Unknown Artist'],
      album: track.albumTitle || 'Unknown Album',
      albumId: track.albumId,
      duration: track.audioDuration || 0,
      filePath: 'dummy'
    };
    player.addToQueue([mappedTrack]);
  };

  return (
    <>
      <header className="nim-header">
        <div className="search-input-container">
          <Search size={24} className="search-icon" />
          <input 
            type="text" 
            className="search-input" 
            placeholder="Search for songs, artists, or albums..." 
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoFocus
          />
        </div>
      </header>
      <div className="nim-content search-results-content">
        {!query && <div className="search-empty">Type something to search</div>}
        {loading && <div className="search-loading">Searching...</div>}
        
        {results && !loading && (
          <div className="search-sections">
            {results.tracks?.length > 0 && (
              <section className="search-section">
                <h2>Songs</h2>
                <div className="track-list">
                  {results.tracks.slice(0, 5).map((track: any) => (
                    <div 
                      key={track.id} 
                      className="track-row"
                      onClick={() => handlePlayTrack(track)}
                      onContextMenu={(e) => showTrackMenu(e, track)}
                    >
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
                      <div className="track-hover-actions">
                        <button 
                          className="track-action-btn" 
                          title={favoriteSet.has(track.id) ? "Unlike Song" : "Save to Liked Songs"} 
                          style={{ color: favoriteSet.has(track.id) ? 'var(--accent-primary)' : 'inherit' }}
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            toggleFavorite.mutate({ trackId: track.id, isFavorite: !favoriteSet.has(track.id) }); 
                          }}
                        >
                          <Heart size={18} fill={favoriteSet.has(track.id) ? 'currentColor' : 'none'} />
                        </button>
                        <button className="track-action-btn" title="Add to Playlist" onClick={(e) => { e.stopPropagation(); /* TODO: Playlist */ }}>
                          <Plus size={18} />
                        </button>
                        <button className="track-action-btn" title="Add to Queue" onClick={(e) => handleQueueTrack(e, track)}>
                          <ListPlus size={18} />
                        </button>
                      </div>
                      <div className="col-duration" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span className="track-time">
                          {Math.floor((track.audioDuration || 0) / 1000 / 60)}:
                          {Math.floor(((track.audioDuration || 0) / 1000) % 60).toString().padStart(2, '0')}
                        </span>
                        <button 
                          className="track-action-btn" 
                          onClick={(e) => {
                            e.stopPropagation();
                            showTrackMenu(e, track);
                          }}
                        >
                          <MoreVertical size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {results.albums?.length > 0 && (
              <section className="search-section">
                <h2>Albums</h2>
                <div className="nim-grid">
                  {results.albums.slice(0, 5).map((album: any) => (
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

            {results.artists?.length > 0 && (
              <section className="search-section">
                <h2>Artists</h2>
                <div className="nim-grid">
                  {results.artists.slice(0, 5).map((artist: any) => (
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
                      <div className="nim-card-title text-center">{artist.name}</div>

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
              </section>
            )}
            
            {results.tracks?.length === 0 && results.albums?.length === 0 && results.artists?.length === 0 && (
              <div className="search-empty">No results found for "{debouncedQuery}"</div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
