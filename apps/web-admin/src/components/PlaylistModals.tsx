import React, { useState, useEffect } from 'react';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { Camera, X } from 'lucide-react';
import { api } from '../api';

export const PlaylistModals: React.FC = () => {
  const [editId, setEditId] = useState<string | null>(null);
  
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editArtwork, setEditArtwork] = useState<string | null>(null);

  const queryClient = useQueryClient();

  const { data: playlistToEdit } = useQuery({
    queryKey: ['playlist', editId],
    queryFn: async () => {
      if (!editId) return null;
      const res = await api.get(`/playlists/${editId}`);
      return res.data;
    },
    enabled: !!editId
  });



  useEffect(() => {
    if (playlistToEdit) {
      setEditName(playlistToEdit.name || '');
      setEditDescription(playlistToEdit.description || '');
      setEditArtwork(null);
    }
  }, [playlistToEdit]);

  useEffect(() => {
    const handleEdit = (e: any) => setEditId(e.detail.id);

    window.addEventListener('nimusic:edit-playlist', handleEdit);

    return () => {
      window.removeEventListener('nimusic:edit-playlist', handleEdit);
    };
  }, []);

  const renamePlaylist = useMutation({
    mutationFn: async (payload: { name?: string, description?: string, artworkBase64?: string }) => {
      if (!editId) return;
      await api.put(`/playlists/${editId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlist', editId] });
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      setEditId(null);
    }
  });

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    
    const payload: any = { name: editName, description: editDescription };
    if (editArtwork) payload.artworkBase64 = editArtwork;
    renamePlaylist.mutate(payload);
  };

  const currentArtworkUrl = playlistToEdit?.artworkPath 
    ? `/api/v1/artwork/playlists/${editId}?v=${playlistToEdit.updatedAt || Date.now()}` 
    : null;

  return (
    <>
      {editId && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '12px', width: '100%', maxWidth: '500px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Edit Playlist</h2>
              <button onClick={() => setEditId(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div style={{ padding: '1.5rem', display: 'flex', gap: '1.5rem' }}>
                <div 
                  style={{
                    width: '160px', height: '160px', borderRadius: '8px', cursor: 'pointer', position: 'relative', overflow: 'hidden',
                    background: editArtwork ? `url(${editArtwork}) center/cover` : currentArtworkUrl ? `url(${currentArtworkUrl}) center/cover` : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)'
                  }}
                  onClick={() => document.getElementById('playlist-modal-cover-upload')?.click()}
                  onMouseEnter={e => e.currentTarget.children[0].setAttribute('style', 'opacity: 1; position: absolute; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; transition: opacity 0.2s')}
                  onMouseLeave={e => e.currentTarget.children[0].setAttribute('style', 'opacity: 0; position: absolute; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; transition: opacity 0.2s')}
                >
                  <div style={{ opacity: 0, position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'opacity 0.2s' }}>
                    <Camera size={32} color="white" />
                  </div>
                </div>
                <input type="file" id="playlist-modal-cover-upload" accept="image/*" style={{ display: 'none' }} onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (ev) => ev.target?.result && setEditArtwork(ev.target.result as string);
                    reader.readAsDataURL(file);
                  }
                }} />
                
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Name</label>
                    <input type="text" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Add a name" autoFocus style={{ width: '100%', padding: '0.75rem', borderRadius: '4px', border: '1px solid var(--border-subtle)', background: 'rgba(0,0,0,0.2)', color: 'white', outline: 'none' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Description</label>
                    <textarea value={editDescription} onChange={e => setEditDescription(e.target.value)} placeholder="Add an optional description" rows={3} style={{ width: '100%', padding: '0.75rem', borderRadius: '4px', border: '1px solid var(--border-subtle)', background: 'rgba(0,0,0,0.2)', color: 'white', outline: 'none', resize: 'none' }} />
                  </div>
                </div>
              </div>
              <div style={{ padding: '1rem 1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
                <button type="button" onClick={() => setEditId(null)} style={{ padding: '0.75rem 1.5rem', borderRadius: '24px', background: 'transparent', color: 'var(--text-primary)', border: 'none', cursor: 'pointer', fontWeight: 600 }}>Cancel</button>
                <button type="submit" disabled={!editName.trim() || renamePlaylist.isPending} style={{ padding: '0.75rem 1.5rem', borderRadius: '24px', background: 'white', color: 'black', border: 'none', cursor: 'pointer', fontWeight: 600, opacity: (!editName.trim() || renamePlaylist.isPending) ? 0.5 : 1 }}>{renamePlaylist.isPending ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
