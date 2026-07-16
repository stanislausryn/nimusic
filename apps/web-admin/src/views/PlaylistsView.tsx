import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useNavigate } from 'react-router-dom';
import { Play, ListMusic, Plus } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useGetInfo } from '../components/GetInfoContext';

export const PlaylistsView = () => {
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { showInfo } = useGetInfo();

  const { data: playlists, isLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const res = await api.get('/playlists');
      return res.data.data || res.data;
    }
  });

  const handlePlayPlaylist = async (e: React.MouseEvent, playlistId: string) => {
    e.stopPropagation();
    try {
      const res = await api.get(`/playlists/${playlistId}`);
      const tracks = res.data.data?.tracks || res.data?.tracks || [];
      if (tracks.length > 0) {
        player.clearQueue();
        player.addToQueue(tracks);
        player.play(tracks[0]);
      }
    } catch(err) {
      console.error('Failed to play playlist', err);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px', gap: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '24px' }}>Playlists</h2>
        <button 
          className="btn btn-primary" 
          onClick={() => {
            window.dispatchEvent(new CustomEvent('nimusic:add-to-playlist', { detail: { type: 'new' } }));
          }}
        >
          <Plus size={18} style={{ marginRight: '8px' }} />
          New Playlist
        </button>
      </div>

      {isLoading ? (
        <div>Loading playlists...</div>
      ) : playlists?.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '20px' }}>
          {playlists.map((p: any) => (
            <div key={p.id} className="album-card" style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '12px', padding: '12px', cursor: 'pointer', transition: 'background 0.2s', position: 'relative' }} onClick={() => navigate(`/playlist/${p.id}`)}>
              <div 
                style={{ 
                  width: '100%', 
                  aspectRatio: '1/1', 
                  background: p.artworkPath 
                    ? `url(/api/v1/artwork/playlists/${p.id}) center/cover` 
                    : p.firstTrackAlbumId 
                      ? `url(/api/v1/artwork/albums/${p.firstTrackAlbumId}) center/cover`
                      : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)',
                  borderRadius: '8px', 
                  marginBottom: '12px', 
                  position: 'relative', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center' 
                }}
              >
                {!p.artworkPath && !p.firstTrackAlbumId && (
                  <ListMusic size={48} color="white" opacity={0.5} />
                )}
                
                <div className="album-play-overlay" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', opacity: 0, transition: 'opacity 0.2s', borderRadius: '8px', pointerEvents: 'none' }}>
                </div>
                <div className="album-play-overlay" style={{ position: 'absolute', bottom: '8px', left: '8px', opacity: 0, transition: 'opacity 0.2s' }}>
                  <button className="btn-icon play-btn" style={{ background: 'var(--primary)', borderRadius: '50%', width: '40px', height: '40px', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} onClick={(e) => handlePlayPlaylist(e, p.id)}>
                    <Play fill="black" stroke="black" size={20} style={{ marginLeft: '4px' }} />
                  </button>
                </div>
              </div>
              <div style={{ position: 'absolute', top: '20px', right: '20px' }}>
                <ActionMenu type="playlist" item={p} onGetInfo={showInfo} />
              </div>
              <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
              <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.5)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.description || 'Playlist'}</div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '40px', color: 'rgba(255,255,255,0.4)' }}>
          No playlists found.
        </div>
      )}
    </div>
  );
};
