/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Play, Pause, MoreHorizontal, Heart } from 'lucide-react';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import { api } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { usePlayContext } from '../../hooks/usePlayContext';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import './LibraryView.css';

interface LibraryViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ player, state }) => {
  const params = useParams<{ type: string }>();
  const [activeTab, setActiveTab] = useState<'albums' | 'artists'>(
    (params.type as 'albums' | 'artists') || 'albums'
  );
  const [albumsRef] = useAutoAnimate<HTMLDivElement>();
  const [artistsRef] = useAutoAnimate<HTMLDivElement>();
  
  React.useEffect(() => {
    if (params.type && ['albums', 'artists'].includes(params.type)) {
      setActiveTab(params.type as any);
    }
  }, [params.type]);

  const navigate = useNavigate();

  const handleTabChange = (tab: 'albums' | 'artists') => {
    setActiveTab(tab);
    navigate(`/library/${tab}`);
  };
  const { showAlbumMenu, showArtistMenu } = useAppContextMenu(player);
  const { playAlbum, playArtist } = usePlayContext(player, state);
  const queryClient = useQueryClient();

  const { data: favoriteAlbums } = useQuery({
    queryKey: ['favorite_albums'],
    queryFn: async () => api.getFavoriteAlbums()
  });
  const { data: favoriteArtists } = useQuery({
    queryKey: ['favorite_artists'],
    queryFn: async () => api.getFavoriteArtists()
  });

  const favoriteAlbumsSet = new Set(favoriteAlbums || []);
  const favoriteArtistsSet = new Set(favoriteArtists || []);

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

  const albumsQuery = useQuery({
    queryKey: ['albums'],
    queryFn: () => api.getAlbums(),
    enabled: activeTab === 'albums',
  });

  const artistsQuery = useQuery({
    queryKey: ['artists'],
    queryFn: () => api.getArtists(),
    enabled: activeTab === 'artists',
  });

  return (
    <>
      <header className="nim-header">
        <h1>Library</h1>
        <div className="nim-tabs">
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
      <div className="nim-content">
        {activeTab === 'albums' && (
          <div className="nim-grid" ref={albumsRef}>
            {albumsQuery.isLoading && <p>Loading albums...</p>}
            {Array.isArray(albumsQuery.data) && albumsQuery.data.map((album: any) => (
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
                <div className="nim-card-subtitle">{album.artistName || 'Unknown Artist'}</div>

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

        {activeTab === 'artists' && (
          <div className="nim-grid" ref={artistsRef}>
            {artistsQuery.isLoading && <p>Loading artists...</p>}
            {Array.isArray(artistsQuery.data) && artistsQuery.data.map((artist: any) => (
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
        )}
      </div>
    </>
  );
};
