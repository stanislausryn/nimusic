import React, { useState, useEffect } from 'react';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { Camera, X } from 'lucide-react';
import { api, getApiBaseUrl } from '../../api/client';
import './PlaylistModals.css';
import { useNavigate } from 'react-router-dom';

export const PlaylistModals: React.FC = () => {
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editArtwork, setEditArtwork] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Fetch playlist details if editing
  const { data: playlistToEdit } = useQuery({
    queryKey: ['playlist', editId],
    queryFn: async () => {
      if (!editId) return null;
      const res = await api.client.get(`/playlists/${editId}`);
      return res.data;
    },
    enabled: !!editId
  });

  const { data: playlistToDelete } = useQuery({
    queryKey: ['playlist', deleteId],
    queryFn: async () => {
      if (!deleteId) return null;
      const res = await api.client.get(`/playlists/${deleteId}`);
      return res.data;
    },
    enabled: !!deleteId
  });

  useEffect(() => {
    if (playlistToEdit) {
      setEditName(playlistToEdit.name || '');
      setEditDescription(playlistToEdit.description || '');
      setEditArtwork(null); // reset pending artwork
    }
  }, [playlistToEdit]);

  useEffect(() => {
    const handleEdit = (e: any) => {
      setEditId(e.detail.id);
    };
    const handleDelete = (e: any) => {
      setDeleteId(e.detail.id);
    };

    window.addEventListener('nimusic:edit-playlist', handleEdit);
    window.addEventListener('nimusic:delete-playlist', handleDelete);

    return () => {
      window.removeEventListener('nimusic:edit-playlist', handleEdit);
      window.removeEventListener('nimusic:delete-playlist', handleDelete);
    };
  }, []);

  const renamePlaylist = useMutation({
    mutationFn: async (payload: { name?: string, description?: string, artworkBase64?: string }) => {
      if (!editId) return;
      await api.client.put(`/playlists/${editId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlist', editId] });
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      setEditId(null);
    }
  });

  const deletePlaylist = useMutation({
    mutationFn: async () => {
      if (!deleteId) return;
      await api.client.delete(`/playlists/${deleteId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      // If we are currently viewing this playlist, go to home
      if (window.location.pathname === `/playlist/${deleteId}`) {
        navigate('/home');
      }
      setDeleteId(null);
    }
  });

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    
    const payload: any = { name: editName, description: editDescription };
    if (editArtwork) {
      payload.artworkBase64 = editArtwork;
    }
    renamePlaylist.mutate(payload);
  };

  const currentArtworkUrl = playlistToEdit?.artworkPath 
    ? `${getApiBaseUrl()}/api/v1/artwork/playlists/${editId}?v=${playlistToEdit.updatedAt || Date.now()}` 
    : null;

  return (
    <>
      {/* EDIT MODAL */}
      {editId && (
        <div className="nim-modal-overlay">
          <div className="nim-modal">
            <div className="nim-modal-header">
              <h2>Edit Playlist</h2>
              <button className="nim-modal-close" onClick={() => setEditId(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div className="nim-modal-content edit-playlist-layout">
                <div 
                  className="edit-playlist-cover"
                  style={{
                    background: editArtwork 
                      ? `url(${editArtwork}) center/cover`
                      : currentArtworkUrl 
                        ? `url(${currentArtworkUrl}) center/cover`
                        : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)',
                  }}
                  onClick={() => document.getElementById('playlist-modal-cover-upload')?.click()}
                >
                  <div className="edit-playlist-cover-overlay">
                    <Camera size={32} color="white" />
                  </div>
                </div>
                <input 
                  type="file" 
                  id="playlist-modal-cover-upload" 
                  accept="image/*" 
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        if (ev.target?.result) {
                          setEditArtwork(ev.target.result as string);
                        }
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                />
                
                <div className="edit-playlist-fields">
                  <div className="nim-form-group">
                    <label>Name</label>
                    <input 
                      type="text" 
                      value={editName} 
                      onChange={e => setEditName(e.target.value)} 
                      placeholder="Add a name"
                      autoFocus
                    />
                  </div>
                  <div className="nim-form-group">
                    <label>Description</label>
                    <textarea 
                      value={editDescription} 
                      onChange={e => setEditDescription(e.target.value)} 
                      placeholder="Add an optional description"
                      rows={3}
                    />
                  </div>
                </div>
              </div>
              <div className="nim-modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setEditId(null)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={!editName.trim()}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      {deleteId && (
        <div className="nim-modal-overlay">
          <div className="nim-modal">
            <div className="nim-modal-header">
              <h2>Delete from Your Library?</h2>
              <button className="nim-modal-close" onClick={() => setDeleteId(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="nim-modal-content">
              <p>This will delete <strong>{playlistToDelete?.name || 'this playlist'}</strong> from your library.</p>
            </div>
            <div className="nim-modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
              <button type="button" className="btn-danger" onClick={() => deletePlaylist.mutate()}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
