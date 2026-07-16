import React, { useState, useRef, useEffect } from 'react';
import { MoreVertical, Play, ListMusic, Download, Disc, User, Info, Heart, Edit3, Plus } from 'lucide-react';
import { usePlayer } from '../App';
import { api } from '../api';
import { EditMetadataModal } from './EditMetadataModal';

interface ActionMenuProps {
  type: 'track' | 'album' | 'artist' | 'playlist';
  item: any;
  onNavigate?: (type: 'album' | 'artist' | 'playlist', id: string) => void;
  onGetInfo?: (type: 'track' | 'album' | 'artist' | 'playlist', item: any) => void;
}

export const ActionMenu: React.FC<ActionMenuProps> = ({ type, item, onNavigate, onGetInfo }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [positionStyle, setPositionStyle] = useState<React.CSSProperties>({ right: 0, top: '100%', marginTop: '8px' });
  const [isFavorited, setIsFavorited] = useState<boolean | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { player } = usePlayer();
  
  let user: any = null;
  try {
    user = JSON.parse(localStorage.getItem('nim_admin_user') || 'null');
  } catch (e) {}

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      
      // Calculate position
      if (menuRef.current && dropdownRef.current) {
        const btnRect = menuRef.current.getBoundingClientRect();
        const dropHeight = dropdownRef.current.offsetHeight || 250;
        
        const spaceBelow = window.innerHeight - btnRect.bottom;
        const spaceAbove = btnRect.top;
        
        let newStyle: React.CSSProperties = { right: 0 };
        if (spaceBelow < dropHeight && spaceAbove > dropHeight) {
          newStyle.bottom = '100%';
          newStyle.marginBottom = '8px';
        } else {
          newStyle.top = '100%';
          newStyle.marginTop = '8px';
        }
        setPositionStyle(newStyle);
      }

      // Check favorite status
      api.get(`/me/${type}s/favorites`).then((res) => {
        setIsFavorited(res.data.data.includes(item.id));
      }).catch(err => console.error('Failed to fetch favorite status', err));
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, type, item.id]);

  const handlePlay = async () => {
    setIsOpen(false);
    if (type === 'track') {
      player.clearQueue();
      player.addToQueue([item]);
      player.play(item);
    } else if (type === 'album') {
      const res = await api.get(`/albums/${item.id}`);
      if (res.data.data?.tracks?.length > 0) {
        player.clearQueue();
        player.addToQueue(res.data.data.tracks);
        player.play(res.data.data.tracks[0]);
      }
    } else if (type === 'artist') {
      const res = await api.get(`/artists/${item.id}`);
      if (res.data.data?.tracks?.length > 0) {
        player.clearQueue();
        player.addToQueue(res.data.data.tracks);
        player.play(res.data.data.tracks[0]);
      }
    } else if (type === 'playlist') {
      const res = await api.get(`/playlists/${item.id}`);
      const tracks = res.data.data?.tracks || res.data?.tracks || [];
      if (tracks.length > 0) {
        player.clearQueue();
        player.addToQueue(tracks);
        player.play(tracks[0]);
      }
    }
  };

  const handleAddToQueue = async () => {
    setIsOpen(false);
    if (type === 'track') {
      player.addToQueue([item]);
    } else if (type === 'album') {
      const res = await api.get(`/albums/${item.id}`);
      if (res.data.data?.tracks?.length > 0) {
        player.addToQueue(res.data.data.tracks);
      }
    } else if (type === 'artist') {
      const res = await api.get(`/artists/${item.id}`);
      if (res.data.data?.tracks?.length > 0) {
        player.addToQueue(res.data.data.tracks);
      }
    } else if (type === 'playlist') {
      const res = await api.get(`/playlists/${item.id}`);
      const tracks = res.data.data?.tracks || res.data?.tracks || [];
      if (tracks.length > 0) {
        player.addToQueue(tracks);
      }
    }
  };

  const handleDownload = () => {
    setIsOpen(false);
    const a = document.createElement('a');
    if (type === 'track') {
      a.href = `/api/v1/tracks/${item.id}/stream?download=true`;
      a.download = `${item.title}.flac`;
    } else if (type === 'album') {
      a.href = `/api/v1/albums/${item.id}/download`; // Assuming zip download or similar exists
    } else if (type === 'artist') {
      a.href = `/api/v1/artists/${item.id}/download`;
    }
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleToggleFavorite = async () => {
    setIsOpen(false);
    if (isFavorited == null) return;
    try {
      const newFav = !isFavorited;
      await api.post(`/me/${type}s/${item.id}/favorite`, { isFavorite: newFav });
      setIsFavorited(newFav);
      // Optional: window.location.reload() or refresh the view to reflect changes if needed
    } catch (err) {
      console.error('Failed to toggle favorite', err);
    }
  };

  const menuStyle: React.CSSProperties = {
    background: 'transparent', 
    border: 'none', 
    color: 'white', 
    padding: '10px 16px', 
    textAlign: 'left', 
    cursor: 'pointer', 
    display: 'flex', 
    alignItems: 'center', 
    gap: '12px', 
    borderRadius: '6px',
    fontSize: '14px',
    width: '100%',
    transition: 'background 0.2s',
  };

  return (
    <div ref={menuRef} style={{ position: 'relative' }} className="action-menu-container">
      <button 
        className="btn-icon" 
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
        style={{ padding: '4px', background: 'transparent' }}
      >
        <MoreVertical size={18} />
      </button>

      {isOpen && (
        <div 
          ref={dropdownRef}
          style={{
            position: 'absolute', background: 'var(--bg-elevated, #2a2a2a)',
            border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', zIndex: 1000,
            minWidth: '200px', display: 'flex', flexDirection: 'column',
            boxShadow: '0 8px 24px rgba(0,0,0,0.5)', padding: '6px',
            ...positionStyle
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button className="action-menu-btn" onClick={handlePlay} style={menuStyle}>
            <Play size={16} /> Play
          </button>
          
          <button className="action-menu-btn" onClick={handleAddToQueue} style={menuStyle}>
            <ListMusic size={16} /> Add to Queue
          </button>
          
          {(type === 'track' || type === 'album') && (
            <button style={menuStyle} onClick={() => {
              setIsOpen(false);
              window.dispatchEvent(new CustomEvent('nimusic:add-to-playlist', { detail: { type, item } }));
            }} className="action-menu-btn">
              <Plus size={16} /> Add to Playlist
            </button>
          )}

          {type === 'playlist' && (
            <>
              <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '4px 0' }} />
              <button className="action-menu-btn" style={menuStyle} onClick={() => {
                setIsOpen(false);
                window.dispatchEvent(new CustomEvent('nimusic:edit-playlist', { detail: { id: item.id } }));
              }}>
                <Edit3 size={16} /> Edit Details
              </button>
              <button className="action-menu-btn" style={{ ...menuStyle, color: 'var(--text-primary)' }} onClick={async () => {
                if (window.confirm('Are you sure you want to delete this playlist?')) {
                  setIsOpen(false);
                  try {
                    await api.delete(`/playlists/${item.id}`);
                    window.dispatchEvent(new CustomEvent('nimusic:playlist-deleted', { detail: { id: item.id } }));
                  } catch (err) {
                    console.error('Failed to delete playlist', err);
                  }
                }
              }}>
                <Disc size={16} /> Delete Playlist
              </button>
            </>
          )}
          
          {type !== 'playlist' && <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '4px 0' }} />}

          {type === 'track' && item.albumId && (
            <button style={menuStyle} onClick={() => { setIsOpen(false); onNavigate?.('album', item.albumId); }} className="action-menu-btn">
              <Disc size={16} /> Go to Album
            </button>
          )}

          {(type === 'track' || type === 'album') && item.artistId && (
            <button style={menuStyle} onClick={() => { setIsOpen(false); onNavigate?.('artist', item.artistId); }} className="action-menu-btn">
              <User size={16} /> Go to Artist
            </button>
          )}

          <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '4px 0' }} />

          <button style={menuStyle} onClick={handleToggleFavorite} className="action-menu-btn" disabled={isFavorited == null}>
            <Heart size={16} fill={isFavorited ? 'var(--primary)' : 'none'} color={isFavorited ? 'var(--primary)' : 'currentColor'} /> 
            {isFavorited ? 'Remove from Favorites' : 'Add to Favorites'}
          </button>

          <button style={menuStyle} onClick={handleDownload} className="action-menu-btn">
            <Download size={16} /> Download
          </button>
          
          <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '4px 0' }} />

          {type !== 'playlist' && user?.role === 'admin' && (
            <button style={menuStyle} onClick={() => { setIsOpen(false); setShowEditModal(true); }} className="action-menu-btn">
              <Edit3 size={16} /> Edit Metadata
            </button>
          )}
          
          <button style={menuStyle} onClick={() => { setIsOpen(false); onGetInfo?.(type, item); }} className="action-menu-btn">
            <Info size={16} /> Get Info
          </button>
          
          <style>{`
            .action-menu-btn:hover { background: rgba(255,255,255,0.1) !important; }
          `}</style>
        </div>
      )}
      
      {showEditModal && (
        <EditMetadataModal 
          type={type} 
          item={item} 
          onClose={() => setShowEditModal(false)} 
        />
      )}
    </div>
  );
};
