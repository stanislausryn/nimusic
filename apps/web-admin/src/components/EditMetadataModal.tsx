import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import { api } from '../api';
import { showToast } from '../App';
import { useQueryClient } from '@tanstack/react-query';

interface EditMetadataModalProps {
  item: any;
  type: 'track' | 'album' | 'artist' | 'playlist';
  onClose: () => void;
}

export const EditMetadataModal: React.FC<EditMetadataModalProps> = ({ item, type, onClose }) => {
  const [formData, setFormData] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (type === 'track') {
      setFormData({
        title: item.title || '',
        artists: item.artists ? item.artists.join(', ') : '',
        album: item.album || '',
        year: item.year || '',
        genres: item.genres ? item.genres.join(', ') : '',
      });
    } else if (type === 'album') {
      setFormData({
        title: item.title || '',
        artistName: item.artistName || item.artist?.name || '',
        year: item.year || '',
        genres: item.genres ? item.genres.join(', ') : '',
        description: item.description || '',
      });
    } else if (type === 'artist') {
      setFormData({
        name: item.name || '',
        tags: item.tags ? item.tags.join(', ') : '',
        description: item.description || '',
      });
    }
  }, [item, type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload: any = { ...formData };
      
      // Transform comma-separated fields to arrays
      if (typeof payload.artists === 'string') payload.artists = payload.artists ? payload.artists.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
      if (typeof payload.genres === 'string') payload.genres = payload.genres ? payload.genres.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
      if (typeof payload.tags === 'string') payload.tags = payload.tags ? payload.tags.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
      if (payload.year) payload.year = parseInt(payload.year, 10) || null;

      if (type === 'track') {
        await api.patch(`/tracks/${item.id}`, payload);
        queryClient.invalidateQueries({ queryKey: ['tracks'] });
      } else if (type === 'album') {
        await api.patch(`/albums/${item.id}`, payload);
        queryClient.invalidateQueries({ queryKey: ['albums'] });
      } else if (type === 'artist') {
        await api.patch(`/artists/${item.id}`, payload);
        queryClient.invalidateQueries({ queryKey: ['artists'] });
      }

      showToast('Metadata updated successfully');
      onClose();
    } catch (err: any) {
      console.error(err);
      showToast(err.response?.data?.error?.message || 'Failed to update metadata');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
    }} onClick={onClose}>
      <div 
        style={{
          background: 'var(--bg-elevated, #242424)', borderRadius: '12px',
          width: '500px', maxWidth: '90%', padding: '24px',
          border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ margin: 0, fontSize: '20px' }}>Edit Metadata</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {type === 'track' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Title</label>
                <input name="title" value={formData.title || ''} onChange={handleChange} className="input-field" required />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Artists (comma separated)</label>
                <input name="artists" value={formData.artists || ''} onChange={handleChange} className="input-field" required />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Album</label>
                <input name="album" value={formData.album || ''} onChange={handleChange} className="input-field" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Year</label>
                <input name="year" type="number" value={formData.year || ''} onChange={handleChange} className="input-field" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Genres (comma separated)</label>
                <input name="genres" value={formData.genres || ''} onChange={handleChange} className="input-field" />
              </div>
            </>
          )}

          {type === 'album' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Title</label>
                <input name="title" value={formData.title || ''} onChange={handleChange} className="input-field" required />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Artist</label>
                <input name="artistName" value={formData.artistName || ''} onChange={handleChange} className="input-field" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Year</label>
                <input name="year" type="number" value={formData.year || ''} onChange={handleChange} className="input-field" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Genres (comma separated)</label>
                <input name="genres" value={formData.genres || ''} onChange={handleChange} className="input-field" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Description</label>
                <textarea name="description" value={formData.description || ''} onChange={handleChange} className="input-field" rows={4} />
              </div>
            </>
          )}

          {type === 'artist' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Name</label>
                <input name="name" value={formData.name || ''} onChange={handleChange} className="input-field" required />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Tags (comma separated)</label>
                <input name="tags" value={formData.tags || ''} onChange={handleChange} className="input-field" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Description</label>
                <textarea name="description" value={formData.description || ''} onChange={handleChange} className="input-field" rows={4} />
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
            <button type="button" onClick={onClose} style={{
              background: 'transparent', border: 'none', color: 'var(--text-secondary)',
              padding: '8px 16px', borderRadius: '24px', cursor: 'pointer', fontWeight: 500
            }}>
              Cancel
            </button>
            <button type="submit" disabled={isSaving} style={{
              background: 'var(--primary)', border: 'none', color: '#000',
              padding: '8px 20px', borderRadius: '24px', cursor: 'pointer', fontWeight: 600,
              display: 'flex', alignItems: 'center', gap: '8px'
            }}>
              <Save size={16} />
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
          <style>{`
            .input-field {
              background: rgba(0,0,0,0.2);
              border: 1px solid rgba(255,255,255,0.1);
              color: white;
              padding: 10px 12px;
              border-radius: 6px;
              font-family: inherit;
              font-size: 14px;
            }
            .input-field:focus {
              outline: none;
              border-color: var(--primary);
            }
          `}</style>
        </form>
      </div>
    </div>
  );
};
