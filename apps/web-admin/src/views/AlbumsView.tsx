import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Play, Search } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useGetInfo } from '../components/GetInfoContext';
import { useNavigate } from 'react-router-dom';

export const AlbumsView = () => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedQuery, setDebouncedQuery] = React.useState('');
  const { showInfo } = useGetInfo();
  const navigate = useNavigate();
  const { player } = usePlayer();
  
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: albums, isLoading } = useQuery({
    queryKey: ['albums-all', debouncedQuery],
    queryFn: async () => {
      if (debouncedQuery) {
        const res = await api.get(`/search?q=${encodeURIComponent(debouncedQuery)}`);
        return res.data.data.albums || [];
      } else {
        const res = await api.get('/albums?limit=50');
        return res.data.data || res.data;
      }
    }
  });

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

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px', gap: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '24px' }}>Albums</h2>
        <div style={{ position: 'relative', width: '300px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.4)' }} />
          <input 
            type="text" 
            placeholder="Search albums..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{ width: '100%', padding: '10px 10px 10px 40px', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', color: 'white' }}
          />
        </div>
      </div>

      {isLoading ? (
        <div>Loading albums...</div>
      ) : albums?.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '20px' }}>
          {albums.map((a: any) => (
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
                  <button className="btn-icon play-btn" style={{ background: 'var(--primary)', borderRadius: '50%', width: '40px', height: '40px', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} onClick={(e) => handlePlayAlbum(e, a.id)}>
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
      ) : (
        <div style={{ textAlign: 'center', padding: '40px', color: 'rgba(255,255,255,0.4)' }}>
          No albums found.
        </div>
      )}
    </div>
  );
};
