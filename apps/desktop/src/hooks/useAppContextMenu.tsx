import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { Play, ListPlus, Download, Info, Trash2, Edit3, Share2, Disc3, Mic2, User as UserIcon, Plus, ExternalLink, Heart } from 'lucide-react';
import { useContextMenu, ContextMenuItem } from '../components/ContextMenu/ContextMenuContext';
import { api } from '../api/client';
import type { HTML5PlayerEngine, Track } from '@nimusic/player';

export const useAppContextMenu = (player: HTML5PlayerEngine) => {
  const { showMenu, showInfo } = useContextMenu();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isAdmin = (() => {
    try {
      const token = localStorage.getItem('nimusic_desktop_token');
      if (token && token.includes('.')) {
        const payload = JSON.parse(atob(token.split('.')[1] || ''));
        if (payload.role === 'admin') return true;
      }
      const userStr = localStorage.getItem('nimusic_desktop_user');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user.role === 'admin') return true;
      }
    } catch(e) {}
    return false;
  })();

  const { data: playlists } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const res = await api.client.get('/playlists');
      return res.data;
    }
  });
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

  const addToPlaylist = useMutation({
    mutationFn: async ({ playlistId, trackId }: { playlistId: string, trackId: string }) => {
      await api.client.post(`/playlists/${playlistId}/tracks`, { trackId });
    },
    onSuccess: (_, { playlistId }) => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] });
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

  const addAlbumToPlaylist = useMutation({
    mutationFn: async ({ playlistId, albumId }: { playlistId: string, albumId: string }) => {
      const res = await api.getAlbum(albumId);
      const tracks = res.tracks || [];
      for (const t of tracks) {
        await api.client.post(`/playlists/${playlistId}/tracks`, { trackId: t.id });
      }
    },
    onSuccess: (_, { playlistId }) => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] });
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

  const removeFromPlaylist = useMutation({
    mutationFn: async ({ playlistId, position }: { playlistId: string, position: number }) => {
      await api.client.delete(`/playlists/${playlistId}/position/${position}`);
    },
    onSuccess: (_, { playlistId }) => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] });
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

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

  const createPlaylistAndAdd = useMutation({
    mutationFn: async ({ trackId }: { trackId: string }) => {
      const name = `My Playlist #${(playlists?.length || 0) + 1}`;
      const res = await api.client.post('/playlists', { name });
      await api.client.post(`/playlists/${res.data.id}/tracks`, { trackId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

  const createPlaylistAndAddAlbum = useMutation({
    mutationFn: async ({ albumId }: { albumId: string }) => {
      const name = `My Playlist #${(playlists?.length || 0) + 1}`;
      const res = await api.client.post('/playlists', { name });
      const playlistId = res.data.id;
      
      const albumRes = await api.getAlbum(albumId);
      const tracks = albumRes.tracks || [];
      for (const t of tracks) {
        await api.client.post(`/playlists/${playlistId}/tracks`, { trackId: t.id });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

  const showTrackMenu = (e: React.MouseEvent, track: any, options?: { playlistId?: string, position?: number }) => {
    e.preventDefault();
    e.stopPropagation();

    const mappedTrack: Track = {
      id: track.id,
      title: track.title,
      artists: Array.isArray(track.artists) ? track.artists : ['Unknown Artist'],
      album: track.albumTitle || track.album || 'Unknown Album',
      albumId: track.albumId,
      duration: track.duration || track.audioDuration || 0,
      filePath: 'dummy'
    };

    const isLiked = favoriteSet.has(track.id);

    const items: ContextMenuItem[] = [
      { 
        label: 'Play', 
        icon: <Play size={16}/>, 
        onClick: () => {
          player.clearQueue();
          player.addToQueue([mappedTrack]);
          player.play(mappedTrack);
        }
      },
      { 
        label: 'Add to Queue', 
        icon: <ListPlus size={16}/>, 
        onClick: () => player.addToQueue([mappedTrack])
      },
      { 
        label: isLiked ? 'Unfavorite Song' : 'Favorite Song', 
        icon: isLiked ? <Heart size={16} fill="currentColor" /> : <Heart size={16}/>, 
        onClick: () => toggleFavorite.mutate({ trackId: track.id, isFavorite: !isLiked })
      },
      { 
        label: 'Add to Playlist', 
        icon: <Plus size={16}/>, 
        subItems: [
          { label: 'New Playlist', icon: <Plus size={16}/>, isNewPlaylistAction: true, onClick: () => createPlaylistAndAdd.mutate({ trackId: track.id }) },
          { divider: true, label: '' },
          ...(playlists || []).filter((p: any) => !p.id.startsWith('liked-songs')).map((p: any) => ({
            label: p.name,
            onClick: () => addToPlaylist.mutate({ playlistId: p.id, trackId: track.id })
          }))
        ]
      },
      { label: 'Download', icon: <Download size={16}/>, onClick: () => {
          const a = document.createElement('a');
          a.href = `http://localhost:3000/api/v1/tracks/${track.id}/stream?download=true`;
          a.download = `${track.title}.flac`;
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      } },
      ...(options?.playlistId && options?.position !== undefined ? [
        { label: 'Remove from Playlist', icon: <Trash2 size={16}/>, onClick: () => {
          removeFromPlaylist.mutate({ playlistId: options.playlistId!, position: options.position! });
        } },
      ] : []),
      { label: 'Go to Album', icon: <ExternalLink size={16}/>, onClick: () => { if(track.albumId) navigate(`/album/${track.albumId}`); } },
      { label: 'Go to Artist', icon: <ExternalLink size={16}/>, onClick: () => { 
          if(track.artists?.length) {
            api.search(track.artists[0]).then(res => {
              if (res.artists && res.artists.length > 0) {
                navigate(`/artist/${res.artists[0].id}`);
              }
            }).catch(console.error);
          }
      } },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { 
          if (showInfo) {
            // Optimistically show mapped track
            showInfo(mappedTrack);
            // Fetch fresh from server for accurate play count/stats
            api.client.get(`/tracks/${track.id}`).then(res => {
              if (res.data?.data) {
                showInfo(res.data.data);
              }
            }).catch(console.error);
          }
      } },
    ];

    showMenu(e, items, mappedTrack);
  };

  const showAlbumMenu = (e: React.MouseEvent, album: any) => {
    e.preventDefault();
    e.stopPropagation();

    const isLiked = favoriteAlbumsSet.has(album.id);

    const items: ContextMenuItem[] = [
      { label: 'Play Album', icon: <Play size={16}/>, onClick: async () => {
          try {
            const res = await api.getAlbum(album.id);
            const tracks = res.data.tracks.map((t: any) => ({ ...t, albumId: album.id, album: album.title, filePath: 'dummy' }));
            if (tracks.length > 0) {
              player.clearQueue();
              player.addToQueue(tracks);
              player.play(tracks[0]);
            }
          } catch(e) {}
      }},
      { label: 'Add to Queue', icon: <ListPlus size={16}/>, onClick: async () => {
          try {
            const res = await api.getAlbum(album.id);
            const tracks = res.data.tracks.map((t: any) => ({ ...t, albumId: album.id, album: album.title, filePath: 'dummy' }));
            player.addToQueue(tracks);
          } catch(e) {}
      }},
      { 
        label: isLiked ? 'Unfavorite Album' : 'Favorite Album', 
        icon: isLiked ? <Heart size={16} fill="currentColor" /> : <Heart size={16}/>, 
        onClick: () => toggleFavoriteAlbum.mutate({ albumId: album.id, isFavorite: !isLiked })
      },
      { 
        label: 'Add to Playlist', 
        icon: <Plus size={16}/>, 
        subItems: [
          { label: 'New Playlist', icon: <Plus size={16}/>, isNewPlaylistAction: true, onClick: () => createPlaylistAndAddAlbum.mutate({ albumId: album.id }) },
          { divider: true, label: '' },
          ...(playlists || []).filter((p: any) => !p.id.startsWith('liked-songs')).map((p: any) => ({
            label: p.name,
            onClick: () => addAlbumToPlaylist.mutate({ playlistId: p.id, albumId: album.id })
          }))
        ]
      },
      { divider: true, label: '' },
      { label: 'Go to Album', icon: <ExternalLink size={16}/>, onClick: () => navigate(`/album/${album.id}`) },
      { label: 'Go to Artist', icon: <ExternalLink size={16}/>, onClick: () => { 
          if(album.artistId) {
            navigate(`/artist/${album.artistId}`);
          } else if (album.artistName || album.artist?.name) {
            api.search(album.artistName || album.artist?.name).then(res => {
              if (res.artists && res.artists.length > 0) navigate(`/artist/${res.artists[0].id}`);
            }).catch(console.error);
          }
      } },
      { label: 'Download', icon: <Download size={16}/>, onClick: () => {
          const a = document.createElement('a');
          a.href = `http://localhost:3000/api/v1/albums/${album.id}/download`; // Note: assume server has a download endpoint or just dummy action
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      } },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { showInfo && showInfo({ ...album, _type: 'album' }) } },
    ];

    const dummyTrack = {
      id: album.id,
      title: album.title,
      artists: [album.artistName || album.artist?.name || 'Unknown Artist'],
      albumId: album.id,
      duration: 0,
      filePath: ''
    } as any;
    
    showMenu(e, items, dummyTrack);
  };

  const showArtistMenu = (e: React.MouseEvent, artist: any) => {
    e.preventDefault();
    e.stopPropagation();

    const isLiked = favoriteArtistsSet.has(artist.id);

    const items: ContextMenuItem[] = [
      { label: 'Play Artist', icon: <Play size={16}/>, onClick: async () => {
          try {
            const res = await api.getArtist(artist.id);
            const tracks = (res.data.tracks || []).map((t: any) => ({ ...t, filePath: 'dummy' }));
            if (tracks.length > 0) {
              player.clearQueue();
              player.addToQueue(tracks);
              player.play(tracks[0]);
            }
          } catch(e) {}
      }},
      { 
        label: isLiked ? 'Unfavorite Artist' : 'Favorite Artist', 
        icon: isLiked ? <Heart size={16} fill="currentColor" /> : <Heart size={16}/>, 
        onClick: () => toggleFavoriteArtist.mutate({ artistId: artist.id, isFavorite: !isLiked })
      },
      { divider: true, label: '' },
      { label: 'Go to Artist', icon: <ExternalLink size={16}/>, onClick: () => navigate(`/artist/${artist.id}`) },
      { label: 'Download', icon: <Download size={16}/>, onClick: () => {
          const a = document.createElement('a');
          a.href = `http://localhost:3000/api/v1/artists/${artist.id}/download`; 
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      } },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { showInfo && showInfo({ ...artist, _type: 'artist' }) } },
    ];

    const dummyTrack = {
      id: artist.id,
      title: artist.name,
      artists: ['Artist'],
      albumId: undefined,
      artistId: artist.id,
      duration: 0,
      filePath: ''
    } as any;

    showMenu(e, items, dummyTrack);
  };

  const showPlaylistMenu = (e: React.MouseEvent, playlist: any) => {
    e.preventDefault();
    e.stopPropagation();

    const items: ContextMenuItem[] = [
      { label: 'Play Playlist', icon: <Play size={16}/>, onClick: async () => {
          try {
            const res = await api.client.get(`/playlists/${playlist.id || playlist.name}`);
            const tracks = (res.data.data?.tracks || res.data.tracks || []).map((t: any) => ({ ...t, filePath: 'dummy' }));
            if (tracks.length > 0) {
              player.clearQueue();
              player.addToQueue(tracks);
              player.play(tracks[0]);
            }
          } catch(e) {}
      }},
      { label: 'Add to Queue', icon: <ListPlus size={16}/>, onClick: async () => {
          try {
            const res = await api.client.get(`/playlists/${playlist.id || playlist.name}`);
            const tracks = (res.data.data?.tracks || res.data.tracks || []).map((t: any) => ({ ...t, filePath: 'dummy' }));
            player.addToQueue(tracks);
          } catch(e) {}
      }},
      { divider: true, label: '' },
      ...(playlist.id && !playlist.id.startsWith('liked-songs-') ? [
        { label: 'Edit Playlist', icon: <Edit3 size={16}/>, onClick: () => {
          window.dispatchEvent(new CustomEvent('nimusic:edit-playlist', { detail: { id: playlist.id } }));
        } },
        { label: 'Delete Playlist', icon: <Trash2 size={16}/>, onClick: () => {
          window.dispatchEvent(new CustomEvent('nimusic:delete-playlist', { detail: { id: playlist.id } }));
        } },
        { divider: true, label: '' } as ContextMenuItem,
      ] : []),
      { label: 'Download', icon: <Download size={16}/>, onClick: () => {
          const a = document.createElement('a');
          a.href = `http://localhost:3000/api/v1/playlists/${playlist.id}/download`; 
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      } },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { showInfo && showInfo({ ...playlist, _type: 'playlist' }) } },
    ];

    const dummyTrack = {
      id: playlist.id || playlist.name,
      title: playlist.name,
      artists: ['Playlist'],
      duration: 0,
      filePath: '',
      _type: 'playlist',
      playlistId: playlist.id,
      artworkPath: playlist.artworkPath
    } as any;

    showMenu(e, items, dummyTrack);
  };

  const showGenreMenu = (e: React.MouseEvent, genre: any) => {
    e.preventDefault();
    e.stopPropagation();

    const genreName = typeof genre === 'string' ? genre : genre.name;

    const items: ContextMenuItem[] = [
      { label: 'Play Genre', icon: <Play size={16}/>, onClick: async () => {
          try {
            const res = await api.client.get(`/genres/${encodeURIComponent(genreName)}`);
            const tracks = (res.data.data?.tracks || res.data.tracks || []).map((t: any) => ({ ...t, filePath: 'dummy' }));
            if (tracks.length > 0) {
              player.clearQueue();
              player.addToQueue(tracks);
              player.play(tracks[0]);
            }
          } catch(e) {}
      }},
      { label: 'Add to Queue', icon: <ListPlus size={16}/>, onClick: async () => {
          try {
            const res = await api.client.get(`/genres/${encodeURIComponent(genreName)}`);
            const tracks = (res.data.data?.tracks || res.data.tracks || []).map((t: any) => ({ ...t, filePath: 'dummy' }));
            player.addToQueue(tracks);
          } catch(e) {}
      }},
      { divider: true, label: '' },
      { label: 'Download', icon: <Download size={16}/>, onClick: () => {
          const a = document.createElement('a');
          a.href = `http://localhost:3000/api/v1/genres/${encodeURIComponent(genreName)}/download`; 
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      } },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { 
        showInfo && showInfo({ 
          name: genreName, 
          id: typeof genre === 'string' ? genreName : (genre.id || genreName),
          _type: 'genre' 
        });
      } },
    ];

    const dummyTrack = {
      id: genreName,
      title: genreName,
      artists: ['Genre'],
      duration: 0,
      filePath: '',
      _type: 'genre'
    } as any;

    showMenu(e, items, dummyTrack);
  };

  const showMixMenu = (e: React.MouseEvent, mix: any) => {
    e.preventDefault();
    e.stopPropagation();

    const items: ContextMenuItem[] = [
      { label: 'Play Mix', icon: <Play size={16}/>, onClick: async () => {
          const tracks = (mix.tracks || []).map((t: any) => ({ ...t, filePath: 'dummy', context: { type: 'mix', id: mix.id } }));
          if (tracks.length > 0) {
            player.clearQueue();
            player.addToQueue(tracks);
            player.play(tracks[0]);
          }
      }},
      { label: 'Add to Queue', icon: <ListPlus size={16}/>, onClick: async () => {
          const tracks = (mix.tracks || []).map((t: any) => ({ ...t, filePath: 'dummy', context: { type: 'mix', id: mix.id } }));
          player.addToQueue(tracks);
      }},
      { divider: true, label: '' },
      { label: 'Download', icon: <Download size={16}/>, onClick: () => {
          const a = document.createElement('a');
          a.href = `http://localhost:3000/api/v1/mixes/${mix.id}/download`; 
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      } },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { 
        showInfo && showInfo({ 
          name: mix.title, 
          id: mix.id,
          tracks: mix.tracks || [],
          _type: 'mix' 
        });
      } },
    ];

    const dummyTrack = {
      id: mix.id,
      title: mix.title,
      artists: ['Mix'],
      albumId: mix.tracks?.[0]?.albumId,
      duration: 0,
      filePath: '',
      _type: 'mix',
      tracks: mix.tracks || []
    } as any;

    showMenu(e, items, dummyTrack);
  };

  const showLocalTrackMenu = (e: React.MouseEvent, track: any) => {
    e.preventDefault();
    e.stopPropagation();

    const items: ContextMenuItem[] = [
      { 
        label: 'Play', 
        icon: <Play size={16}/>, 
        onClick: () => {
          player.clearQueue();
          player.addToQueue([track]);
          player.play(track);
        }
      },
      { 
        label: 'Add to Queue', 
        icon: <ListPlus size={16}/>, 
        onClick: () => player.addToQueue([track])
      },
      { 
        label: 'Add to Playlist', 
        icon: <Plus size={16}/>, 
        subItems: [
          { label: 'New Playlist', icon: <Plus size={16}/>, isNewPlaylistAction: true, onClick: () => createPlaylistAndAdd.mutate({ trackId: track.id }) },
          { divider: true, label: '' },
          ...(playlists || []).filter((p: any) => !p.id.startsWith('liked-songs')).map((p: any) => ({
            label: p.name,
            onClick: () => addToPlaylist.mutate({ playlistId: p.id, trackId: track.id })
          }))
        ]
      },
      { label: 'Go to Album', icon: <ExternalLink size={16}/>, onClick: () => { if(track.albumId) navigate(`/local-album/${encodeURIComponent(track.albumId)}`); } },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { 
          if (showInfo) {
            // Provide info without ID and other server-specific fields
            const localInfo = {
              title: track.title,
              artists: track.artists,
              albumTitle: track.album,
              duration: track.duration,
              filePath: track.filePath,
              _type: 'local-track'
            };
            showInfo(localInfo);
          }
      } },
    ];

    const dummyTrack = {
      id: track.id,
      title: track.title,
      artists: track.artists,
      albumId: track.albumId,
      duration: track.duration,
      filePath: track.filePath,
      coverArtBase64: track.coverArtBase64,
      _type: 'local-track'
    } as any;

    showMenu(e, items, dummyTrack);
  };

  const showLocalAlbumMenu = (e: React.MouseEvent, album: any) => {
    e.preventDefault();
    e.stopPropagation();

    const items: ContextMenuItem[] = [
      { label: 'Play Album', icon: <Play size={16}/>, onClick: () => {
          const tracks = album.tracks.map((t: any) => ({ 
            id: btoa(encodeURIComponent(t.filePath)), 
            title: t.title,
            artists: t.artists,
            album: album.title,
            albumId: album.albumKey, 
            duration: t.durationMs,
            filePath: t.filePath,
            context: { type: 'local-album', id: album.albumKey }
          }));
          if (tracks.length > 0) {
            player.clearQueue();
            player.addToQueue(tracks);
            player.play(tracks[0]);
          }
      }},
      { label: 'Add to Queue', icon: <ListPlus size={16}/>, onClick: () => {
          const tracks = album.tracks.map((t: any) => ({ 
            id: btoa(encodeURIComponent(t.filePath)), 
            title: t.title,
            artists: t.artists,
            album: album.title,
            albumId: album.albumKey, 
            duration: t.durationMs,
            filePath: t.filePath,
            context: { type: 'local-album', id: album.albumKey }
          }));
          player.addToQueue(tracks);
      }},
      { divider: true, label: '' },
      { label: 'Go to Album', icon: <ExternalLink size={16}/>, onClick: () => navigate(`/local-album/${encodeURIComponent(album.albumKey)}`) },
      { label: 'Get info', icon: <Info size={16}/>, onClick: () => { 
        showInfo && showInfo({ 
          title: album.title,
          artistName: album.artistName,
          year: album.year,
          genre: album.genre,
          trackCount: album.tracks?.length,
          _type: 'local-album' 
        }) 
      } },
    ];

    const dummyTrack = {
      id: album.albumKey,
      title: album.title,
      artists: [album.artistName || 'Unknown Artist'],
      albumId: album.albumKey,
      duration: 0,
      filePath: '',
      coverArtBase64: album.coverArtBase64,
      _type: 'local-album'
    } as any;

    showMenu(e, items, dummyTrack);
  };

  return { showTrackMenu, showAlbumMenu, showArtistMenu, showPlaylistMenu, showGenreMenu, showMixMenu, showLocalTrackMenu, showLocalAlbumMenu };
};
