import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Play } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useNavigateToArtist } from '../hooks/useNavigateToArtist';
import { useGetInfo } from '../components/GetInfoContext';
import { useNavigate } from 'react-router-dom';

export const FavoritesView = () => {
  const { showInfo } = useGetInfo();
  const navigate = useNavigate();
  const navigateToArtist = useNavigateToArtist();
  const { player } = usePlayer();
  const [activeTab, setActiveTab] = React.useState<'tracks' | 'albums' | 'artists'>('tracks');

  const { data: favoriteTracks, isLoading: loadingTracks } = useQuery({
    queryKey: ['favorite_tracks_full'],
    queryFn: async () => {
      const userStr = localStorage.getItem('nim_admin_user') || '{}';
      let userId = '';
      try { userId = JSON.parse(userStr).id; } catch(e) {}
      
      try {
        const res = await api.get(`/playlists/liked-songs-${userId}`);
        return res.data.data?.tracks || res.data?.tracks || [];
      } catch (e) {
        return [];
      }
    }
  });

  const { data: favoriteAlbums, isLoading: loadingAlbums } = useQuery({
    queryKey: ['favorite_albums_full'],
    queryFn: async () => {
      const idsRes = await api.get('/me/albums/favorites');
      const ids = idsRes.data.data || [];
      if (ids.length === 0) return [];
      const albumsRes = await Promise.all(ids.map((id: string) => api.get(`/albums/${id}`).catch(() => null)));
      return albumsRes.filter(Boolean).map(r => r?.data?.data);
    }
  });

  const { data: favoriteArtists, isLoading: loadingArtists } = useQuery({
    queryKey: ['favorite_artists_full'],
    queryFn: async () => {
      const idsRes = await api.get('/me/artists/favorites');
      const ids = idsRes.data.data || [];
      if (ids.length === 0) return [];
      const artistsRes = await Promise.all(ids.map((id: string) => api.get(`/artists/${id}`).catch(() => null)));
      return artistsRes.filter(Boolean).map(r => r?.data?.data);
    }
  });

  const handlePlayTracks = (tracksList: any[], startIndex: number) => {
    if (tracksList && tracksList.length > 0) {
      player.clearQueue();
      player.addToQueue(tracksList);
      player.play(tracksList[startIndex]);
    }
  };

  const handlePlayAlbum = async (e: React.MouseEvent, albumId: string) => {
    e.stopPropagation();
    try {
      const res = await api.get(`/albums/${albumId}`);
      const albumData = res.data.data;
      if (albumData?.tracks?.length > 0) {
        player.clearQueue();
        player.addToQueue(albumData.tracks);
        player.play(albumData.tracks[0]);
      }
    } catch(err) {
      console.error('Failed to play album', err);
    }
  };

  const handlePlayArtist = async (e: React.MouseEvent, artistId: string) => {
    e.stopPropagation();
    try {
      const res = await api.get(`/artists/${artistId}`);
      const artistData = res.data.data;
      if (artistData?.tracks?.length > 0) {
        player.clearQueue();
        player.addToQueue(artistData.tracks);
        player.play(artistData.tracks[0]);
      }
    } catch(err) {
      console.error('Failed to play artist', err);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2 style={{ margin: 0, fontSize: '24px', marginBottom: '24px' }}>Favorites</h2>
      
      <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        {['tracks', 'albums', 'artists'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            style={{
              background: 'none',
              border: 'none',
              padding: '12px 16px',
              color: activeTab === tab ? 'white' : 'rgba(255,255,255,0.5)',
              borderBottom: activeTab === tab ? '2px solid var(--primary)' : '2px solid transparent',
              cursor: 'pointer',
              fontWeight: 600,
              textTransform: 'capitalize'
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'tracks' && (
        loadingTracks ? <div>Loading favorite tracks...</div> :
        favoriteTracks?.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}></th>
                <th>Title</th>
                <th>Artist</th>
                <th>Album</th>
                <th>Time</th>
                <th style={{ width: '50px' }}></th>
              </tr>
            </thead>
            <tbody>
              {favoriteTracks.map((t: any, idx: number) => (
                <tr key={t.id}>
                  <td>
                    <button 
                      className="btn btn-icon" 
                      onClick={() => handlePlayTracks(favoriteTracks, idx)}
                    >
                      <Play size={16} />
                    </button>
                  </td>
                  <td>{t.title}</td>
                  <td>
                    <span style={{ cursor: 'pointer' }} onClick={() => navigateToArtist(t.artists?.[0] || t.albumArtist || 'Unknown Artist')}>
                      {t.artists?.join(', ') || t.albumArtist}
                    </span>
                  </td>
                  <td>
                    <span style={{ cursor: 'pointer' }} onClick={() => navigate(`/album/${t.albumId}`)}>
                      {t.album}
                    </span>
                  </td>
                  <td>{t.audioDuration ? `${Math.floor(t.audioDuration / 60000)}:${String(Math.floor((t.audioDuration % 60000) / 1000)).padStart(2, '0')}` : '0:00'}</td>
                  <td style={{ position: 'relative' }}>
                    <ActionMenu type="track" item={t} onGetInfo={showInfo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div style={{ textAlign: 'center', padding: '40px', color: 'rgba(255,255,255,0.4)' }}>No favorite tracks found.</div>
      )}

      {activeTab === 'albums' && (
        loadingAlbums ? <div>Loading favorite albums...</div> :
        (favoriteAlbums && favoriteAlbums.length > 0) ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '20px' }}>
            {favoriteAlbums.map((a: any) => (
              <div key={a.id} className="album-card" style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '12px', padding: '12px', cursor: 'pointer', transition: 'background 0.2s' }} onClick={() => navigate(`/album/${a.id}`)}>
                <div style={{ width: '100%', aspectRatio: '1/1', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', marginBottom: '12px', position: 'relative' }}>
                  <img 
                    src={`/api/v1/artwork/albums/${a.id}`} 
                    alt={a.title} 
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }}
                    onError={(e) => { e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="%23222"><rect width="100" height="100"/></svg>' }}
                  />
                  <div className="album-play-overlay" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', opacity: 0, transition: 'opacity 0.2s', borderRadius: '8px', pointerEvents: 'none' }}>
                  </div>
                  <div className="album-play-overlay" style={{ position: 'absolute', bottom: '8px', left: '8px', opacity: 0, transition: 'opacity 0.2s' }}>
                    <button className="btn-icon play-btn" style={{ background: 'var(--primary)', borderRadius: '50%', width: '40px', height: '40px', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.3)' }} onClick={(e) => handlePlayAlbum(e, a.id)}>
                      <Play fill="black" stroke="black" size={20} style={{ marginLeft: '4px' }} />
                    </button>
                  </div>
                  <div style={{ position: 'absolute', bottom: '8px', right: '8px' }}>
                    <div style={{ background: 'rgba(0,0,0,0.8)', borderRadius: '50%', opacity: 0, transition: 'opacity 0.2s' }} className="album-ellipsis-overlay">
                      <ActionMenu type="album" item={a} onGetInfo={showInfo} />
                    </div>
                  </div>
                </div>
                <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.title}</div>
                <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.5)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.artistName || 'Unknown Artist'}</div>
              </div>
            ))}
          </div>
        ) : <div style={{ textAlign: 'center', padding: '40px', color: 'rgba(255,255,255,0.4)' }}>No favorite albums found.</div>
      )}

      {activeTab === 'artists' && (
        loadingArtists ? <div>Loading favorite artists...</div> :
        (favoriteArtists && favoriteArtists.length > 0) ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '20px' }}>
            {favoriteArtists.map((a: any) => (
              <div key={a.id} className="album-card" style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '12px', padding: '12px', cursor: 'pointer', transition: 'background 0.2s', textAlign: 'center' }} onClick={() => navigate(`/artist/${a.id}`)}>
                <div style={{ width: '100%', aspectRatio: '1/1', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', marginBottom: '12px', position: 'relative' }}>
                  <img 
                    src={`/api/v1/artwork/artists/${a.id}`} 
                    alt={a.name} 
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }}
                    onError={(e) => { e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="%23222"><rect width="100" height="100"/></svg>' }}
                  />
                  <div className="album-play-overlay" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', opacity: 0, transition: 'opacity 0.2s', borderRadius: '8px', pointerEvents: 'none' }}>
                  </div>
                  <div className="album-play-overlay" style={{ position: 'absolute', bottom: '16px', left: '16px', opacity: 0, transition: 'opacity 0.2s' }}>
                    <button className="btn-icon play-btn" style={{ background: 'var(--primary)', borderRadius: '50%', width: '40px', height: '40px', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.3)' }} onClick={(e) => handlePlayArtist(e, a.id)}>
                      <Play fill="black" stroke="black" size={20} style={{ marginLeft: '4px' }} />
                    </button>
                  </div>
                  <div style={{ position: 'absolute', bottom: '16px', right: '16px' }}>
                    <div style={{ background: 'rgba(0,0,0,0.8)', borderRadius: '50%', opacity: 0, transition: 'opacity 0.2s' }} className="album-ellipsis-overlay">
                      <ActionMenu type="artist" item={a} onGetInfo={showInfo} />
                    </div>
                  </div>
                </div>
                <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.name}</div>
              </div>
            ))}
          </div>
        ) : <div style={{ textAlign: 'center', padding: '40px', color: 'rgba(255,255,255,0.4)' }}>No favorite artists found.</div>
      )}

    </div>
  );
};
