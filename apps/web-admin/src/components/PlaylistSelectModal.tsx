import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { X, Plus, ListMusic } from 'lucide-react';
import { showToast } from '../App';

export const PlaylistSelectModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [targetItem, setTargetItem] = useState<{ type: string, item: any } | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleOpen = (e: any) => {
      const { type, item } = e.detail;
      setTargetItem({ type, item });
      setIsOpen(true);
      setIsCreating(false);
      setNewPlaylistName('');
    };

    window.addEventListener('nimusic:add-to-playlist', handleOpen);
    return () => window.removeEventListener('nimusic:add-to-playlist', handleOpen);
  }, []);

  const { data: playlists, isLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const res = await api.get('/playlists');
      return res.data.data || res.data;
    },
    enabled: isOpen
  });

  const addToPlaylist = useMutation({
    mutationFn: async ({ playlistId, trackId }: { playlistId: string, trackId: string }) => {
      await api.post(`/playlists/${playlistId}/tracks`, { trackId });
    },
    onSuccess: (_, { playlistId }) => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] });
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      showToast('Added to playlist');
      setIsOpen(false);
    }
  });

  const addAlbumToPlaylist = useMutation({
    mutationFn: async ({ playlistId, albumId }: { playlistId: string, albumId: string }) => {
      const res = await api.get(`/albums/${albumId}`);
      const tracks = res.data.data?.tracks || [];
      for (const t of tracks) {
        await api.post(`/playlists/${playlistId}/tracks`, { trackId: t.id });
      }
    },
    onSuccess: (_, { playlistId }) => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] });
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      showToast('Added album to playlist');
      setIsOpen(false);
    }
  });

  const createPlaylistAndAdd = useMutation({
    mutationFn: async () => {
      if (!newPlaylistName.trim()) return;
      
      const res = await api.post('/playlists', { name: newPlaylistName });
      const newPlaylistId = res.data.data?.id || res.data?.id;
      
      if (!newPlaylistId) return;

      if (targetItem?.type === 'track') {
        await api.post(`/playlists/${newPlaylistId}/tracks`, { trackId: targetItem.item.id });
      } else if (targetItem?.type === 'album') {
        const albumRes = await api.get(`/albums/${targetItem.item.id}`);
        const tracks = albumRes.data.data?.tracks || [];
        for (const t of tracks) {
          await api.post(`/playlists/${newPlaylistId}/tracks`, { trackId: t.id });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      showToast('Playlist created');
      setIsOpen(false);
    }
  });

  const handleSelectPlaylist = (playlistId: string) => {
    if (!targetItem) return;
    if (targetItem.type === 'track') {
      addToPlaylist.mutate({ playlistId, trackId: targetItem.item.id });
    } else if (targetItem.type === 'album') {
      addAlbumToPlaylist.mutate({ playlistId, albumId: targetItem.item.id });
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }} onClick={() => setIsOpen(false)}>
      <div 
        style={{ 
          background: 'var(--bg-surface)', 
          borderRadius: '12px', 
          width: '400px', 
          maxHeight: '80vh', 
          display: 'flex', 
          flexDirection: 'column', 
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)', 
          border: '1px solid rgba(255,255,255,0.1)' 
        }} 
        onClick={e => e.stopPropagation()}
      >
        <div style={{ padding: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Add to Playlist</h2>
          <button className="btn-icon" onClick={() => setIsOpen(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
            <X size={20} />
          </button>
        </div>

        {targetItem?.type !== 'new' && (
          <div style={{ 
            padding: '16px 20px', 
            background: 'rgba(0,0,0,0.2)', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '12px',
            flexShrink: 0
          }}>
            {targetItem?.item?.artworkPath ? (
               <img 
                 src={`/api/v1/artwork/${targetItem.type}s/${targetItem.item.id}`} 
                 alt="Artwork" 
                 style={{ width: '48px', height: '48px', borderRadius: '4px', objectFit: 'cover' }}
                 onError={(e) => { e.currentTarget.style.display = 'none'; }}
               />
            ) : targetItem?.type === 'track' && targetItem?.item?.albumId ? (
               <img 
                 src={`/api/v1/artwork/albums/${targetItem.item.albumId}`} 
                 alt="Artwork" 
                 style={{ width: '48px', height: '48px', borderRadius: '4px', objectFit: 'cover' }}
                 onError={(e) => { e.currentTarget.style.display = 'none'; }}
               />
            ) : (
               <div style={{ width: '48px', height: '48px', borderRadius: '4px', background: 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                 <ListMusic size={24} color="rgba(255,255,255,0.5)" />
               </div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '1rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {targetItem?.item?.title || targetItem?.item?.name || 'Item'}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {targetItem?.type === 'track' ? 'Track' : 'Album'}
              </div>
            </div>
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
          {isCreating || targetItem?.type === 'new' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '0 20px' }}>
              <input
                type="text"
                placeholder="New Playlist Name"
                className="input-field"
                value={newPlaylistName}
                onChange={e => setNewPlaylistName(e.target.value)}
                autoFocus
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(0,0,0,0.2)', color: 'white' }}
              />
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button className="btn" onClick={() => { setIsCreating(false); if (targetItem?.type === 'new') setIsOpen(false); }} style={{ padding: '8px 16px', borderRadius: '20px' }}>Cancel</button>
                <button 
                  className="btn btn-primary" 
                  onClick={() => createPlaylistAndAdd.mutate()}
                  disabled={!newPlaylistName.trim() || createPlaylistAndAdd.isPending}
                  style={{ padding: '8px 16px', borderRadius: '20px', fontWeight: 'bold' }}
                >
                  {createPlaylistAndAdd.isPending ? 'Creating...' : 'Create & Add'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button 
                onClick={() => setIsCreating(true)}
                style={{
                  width: '100%', padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '12px', 
                  background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)',
                  textAlign: 'left', transition: 'background 0.2s'
                }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <div style={{ width: '40px', height: '40px', borderRadius: '4px', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Plus size={20} />
                </div>
                <span style={{ fontWeight: 500 }}>Create New Playlist</span>
              </button>
              
              {isLoading ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {playlists?.map((p: any) => (
                    <button 
                      key={p.id}
                      onClick={() => handleSelectPlaylist(p.id)}
                      disabled={addToPlaylist.isPending || addAlbumToPlaylist.isPending}
                      style={{
                        width: '100%', padding: '8px 20px', display: 'flex', alignItems: 'center', gap: '12px', 
                        background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)',
                        textAlign: 'left', transition: 'background 0.2s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <div 
                        style={{ 
                          width: '40px', 
                          height: '40px', 
                          borderRadius: '4px', 
                          background: p.artworkPath 
                            ? `url(/api/v1/artwork/playlists/${p.id}) center/cover` 
                            : p.firstTrackAlbumId 
                              ? `url(/api/v1/artwork/albums/${p.firstTrackAlbumId}) center/cover`
                              : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)',
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center' 
                        }}
                      >
                        {!p.artworkPath && !p.firstTrackAlbumId && <ListMusic size={20} color="rgba(255,255,255,0.5)" />}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{p.tracks?.length || 0} tracks</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
