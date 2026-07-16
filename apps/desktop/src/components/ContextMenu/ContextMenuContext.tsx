import React, { createContext, useContext, useState, useRef, ReactNode, useCallback, useEffect } from 'react';
import { Copy, ExternalLink, X, ChevronRight, Search, Plus, ListMusic } from 'lucide-react';
import type { Track } from '@nimusic/player';
import { api } from '../../api/client';

export interface ContextMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  divider?: boolean;
  subItems?: ContextMenuItem[];
  isNewPlaylistAction?: boolean;
}

interface ContextMenuState {
  x: number;
  y: number;
  isRightHalf: boolean;
  isBottomHalf: boolean;
  items: ContextMenuItem[];
  track?: Track; // To show the thumbnail footer
}

interface ContextMenuContextType {
  showMenu: (e: React.MouseEvent, items: ContextMenuItem[], track?: Track) => void;
  hideMenu: () => void;
  showInfo: (item: any) => void;
  hideInfo: () => void;
  showEditMetadata?: (item: any) => void;
  hideEditMetadata?: () => void;
}

const ContextMenuContext = createContext<ContextMenuContextType | undefined>(undefined);

export const useContextMenu = () => {
  const context = useContext(ContextMenuContext);
  if (!context) {
    throw new Error('useContextMenu must be used within a ContextMenuProvider');
  }
  return context;
};

export const ContextMenuProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [menuState, setMenuState] = useState<ContextMenuState | null>(null);
  const [activeSubMenu, setActiveSubMenu] = useState<{ id: number, items: ContextMenuItem[], x: number, y: number } | null>(null);
  const submenuTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const [infoItem, setInfoItem] = useState<any | null>(null);

  const showMenu = useCallback((e: React.MouseEvent, items: ContextMenuItem[], track?: Track) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Determine whether to anchor to top/bottom and left/right based on click position
    const isRightHalf = e.clientX > window.innerWidth / 2;
    const isBottomHalf = e.clientY > window.innerHeight / 2;

    const newState: ContextMenuState = { 
      x: isRightHalf ? window.innerWidth - e.clientX : e.clientX,
      y: isBottomHalf ? window.innerHeight - e.clientY : e.clientY,
      items,
      isRightHalf,
      isBottomHalf
    } as any; // Type patched below
    if (track) newState.track = track;
    setMenuState(newState);
  }, []);

  const hideMenu = useCallback(() => {
    setMenuState(null);
    setActiveSubMenu(null);
  }, []);

  const showInfo = useCallback((item: any) => {
    setInfoItem(item);
  }, []);

  const hideInfo = useCallback(() => {
    setInfoItem(null);
  }, []);

  // Close menu when clicking outside or pressing Escape
  React.useEffect(() => {
    const handleClickOutside = () => hideMenu();
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideMenu();
    };

    if (menuState) {
      document.addEventListener('click', handleClickOutside);
      document.addEventListener('contextmenu', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('contextmenu', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuState, hideMenu]);

  return (
    <ContextMenuContext.Provider value={{ showMenu, hideMenu, showInfo, hideInfo }}>
      {children}
      {menuState && (
        <div 
          className="nim-context-menu" 
          style={{ 
            ...(menuState.isRightHalf ? { right: menuState.x } : { left: menuState.x }),
            ...(menuState.isBottomHalf ? { bottom: menuState.y } : { top: menuState.y })
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
        >
          <div className="nim-context-menu-items">
            {menuState.items.map((item, index) => (
              item.divider ? (
                <div key={index} className="nim-context-menu-divider" />
              ) : (
                <div 
                  key={index}
                  className="nim-context-menu-item-wrapper"
                  onMouseEnter={(e) => {
                    if (submenuTimeoutRef.current) clearTimeout(submenuTimeoutRef.current);
                    if (item.subItems && item.subItems.length > 0) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const parentRect = e.currentTarget.parentElement?.getBoundingClientRect();
                      
                      // Check if it should open to the left if there's no space on the right
                      const isTooFarRight = (parentRect?.right || rect.right) + 200 > window.innerWidth;
                      
                      setActiveSubMenu({
                        id: index,
                        items: item.subItems,
                        x: isTooFarRight ? (parentRect?.left || rect.left) - 200 : (parentRect?.right || rect.right) - 4,
                        y: rect.top - 8 // align with top of the wrapper
                      });
                    } else {
                      submenuTimeoutRef.current = setTimeout(() => {
                        setActiveSubMenu(null);
                      }, 400);
                    }
                  }}
                  onMouseLeave={() => {
                    if (item.subItems && item.subItems.length > 0) {
                      submenuTimeoutRef.current = setTimeout(() => {
                        setActiveSubMenu(null);
                      }, 400);
                    }
                  }}
                >
                  <button 
                    className="nim-context-menu-item" 
                    onClick={() => {
                      if (!item.subItems) {
                        item.onClick?.();
                        hideMenu();
                      }
                    }}
                  >
                    {item.icon && <span className="nim-context-menu-icon">{item.icon}</span>}
                    <span className="nim-context-menu-label" style={{ flex: 1 }}>{item.label}</span>
                    {item.subItems && <span className="nim-context-menu-arrow" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', marginRight: '-6px' }}><ChevronRight size={16} /></span>}
                  </button>
                </div>
              )
            ))}
          </div>
          {menuState.track && (() => {
            const t = menuState.track as any;
            const isPlaylist = t._type === 'playlist';
            const isGenre = t._type === 'genre';
            const isArtist = !!t.artistId && !isPlaylist && !isGenre;
            const isMix = t._type === 'mix';
            
            // Determine background image
            let thumbBg: string | undefined;
            let showDefaultIcon = false;
            
            if (t.coverArtBase64) {
              thumbBg = `url(${t.coverArtBase64})`;
            } else if (isPlaylist && t.artworkPath && t.playlistId) {
              thumbBg = `url(http://localhost:3000/api/v1/artwork/playlists/${t.playlistId})`;
            } else if (isPlaylist || isGenre || (isMix && !t.albumId)) {
              showDefaultIcon = true;
            } else if (isArtist) {
              thumbBg = `url(http://localhost:3000/api/v1/artwork/artists/${t.artistId}?v=2)`;
            } else if (t.albumId) {
              thumbBg = `url(http://localhost:3000/api/v1/artwork/albums/${t.albumId})`;
            }
            
            return (
              <div className="nim-context-menu-footer">
                <div 
                  className="nim-context-menu-thumb"
                  style={{
                    backgroundImage: showDefaultIcon ? 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)' : thumbBg,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    borderRadius: isArtist ? '50%' : 'var(--radius-sm)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {showDefaultIcon && <ListMusic size={20} color="rgba(255,255,255,0.5)" />}
                </div>
                <div className="nim-context-menu-meta">
                  <div className="nim-context-menu-title">{menuState.track!.title}</div>
                  <div className="nim-context-menu-artist">{menuState.track!.artists.join(', ')}</div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
      
      {activeSubMenu && (
        <div 
          className="nim-context-submenu"
          onMouseEnter={() => {
            if (submenuTimeoutRef.current) clearTimeout(submenuTimeoutRef.current);
          }}
          onMouseLeave={() => {
            submenuTimeoutRef.current = setTimeout(() => {
              setActiveSubMenu(null);
            }, 400);
          }}
          style={{
            position: 'fixed',
            left: activeSubMenu.x,
            top: activeSubMenu.y,
            background: 'var(--bg-popover)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '4px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
            minWidth: '200px',
            zIndex: 10001,
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            animation: 'contextMenuFadeIn 0.1s ease-out forwards'
          }}
        >
          {activeSubMenu.items.some(s => s.isNewPlaylistAction) && (
            <div style={{ padding: '6px', marginBottom: '4px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', flex: 1, background: 'rgba(255,255,255,0.05)', borderRadius: '4px', padding: '0 8px' }}>
                <Search size={14} color="var(--text-muted)" />
                <input 
                  type="text" 
                  placeholder="Search" 
                  style={{ flex: 1, background: 'transparent', border: 'none', color: '#fff', padding: '6px 8px', outline: 'none', fontSize: '13px' }} 
                  onClick={e => e.stopPropagation()}
                  onKeyDown={e => e.stopPropagation()}
                  onChange={e => {
                    const val = e.target.value.toLowerCase();
                    const container = e.target.closest('.nim-context-submenu');
                    if (container) {
                      const buttons = container.querySelectorAll('.submenu-item-btn');
                      buttons.forEach((btn: any) => {
                        const text = btn.textContent.toLowerCase();
                        if (text.includes(val)) {
                          btn.style.display = 'flex';
                        } else {
                          btn.style.display = 'none';
                        }
                      });
                    }
                  }}
                />
              </div>
              <button 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  background: 'var(--brand-primary)', 
                  color: '#fff', 
                  border: 'none', 
                  borderRadius: '4px', 
                  padding: '4px',
                  cursor: 'pointer',
                  width: '28px',
                  height: '28px'
                }}
                onClick={() => {
                  const newPlaylistAction = activeSubMenu.items.find(s => s.isNewPlaylistAction);
                  newPlaylistAction?.onClick?.();
                  hideMenu();
                }}
              >
                <Plus size={16} />
              </button>
            </div>
          )}
          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {activeSubMenu.items.map((subItem, subIndex) => (
              subItem.divider ? null : subItem.isNewPlaylistAction ? null : (
                <button 
                  key={subIndex} 
                  className="nim-context-menu-item submenu-item-btn" 
                  onClick={() => {
                    subItem.onClick?.();
                    hideMenu();
                  }}
                >
                  {subItem.icon && <span className="nim-context-menu-icon">{subItem.icon}</span>}
                  <span className="nim-context-menu-label">{subItem.label}</span>
                </button>
              )
            ))}
          </div>
        </div>
      )}

      
      {infoItem && (
        <InfoModal item={infoItem} onClose={hideInfo} />
      )}
    </ContextMenuContext.Provider>
  );
};



const InfoModal: React.FC<{ item: any, onClose: () => void }> = ({ item, onClose }) => {
  const [fullItem, setFullItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInfo = async () => {
      try {
        if (item._type === 'album') {
          const res = await api.client.get(`/albums/${item.id}`);
          setFullItem({ ...res.data, _type: 'album' });
        } else if (item._type === 'artist') {
          const res = await api.client.get(`/artists/${item.id}`);
          setFullItem({ ...res.data, _type: 'artist' });
        } else if (item._type === 'playlist') {
          const res = await api.client.get(`/playlists/${item.id || item.name}`);
          setFullItem({ ...(res.data.data || res.data), _type: 'playlist' });
        } else if (item._type === 'genre') {
          const res = await api.client.get(`/genres/${encodeURIComponent(item.name)}`);
          setFullItem({ name: item.name, id: res.data.data?.id || res.data.id || item.id, tracks: (res.data.data?.tracks || res.data.tracks || []), _type: 'genre' });
        } else if (item._type === 'mix') {
          // Mix tracks are already passed in from the context menu, no API call needed
          setFullItem({ name: item.name || item.title, id: item.id, tracks: item.tracks || [], _type: 'mix' });
        } else if (item._type === 'local-album') {
          setFullItem({ ...item });
        } else if (item._type === 'local-track') {
          setFullItem({ ...item });
        } else {
          const res = await api.client.get(`/tracks/${item.id}`);
          setFullItem({ ...res.data, _type: 'track' });
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchInfo();
  }, [item.id, item._type]);

  const data = fullItem || item;

  const formatSize = (bytes: number) => {
    if (!bytes) return 'Unknown';
    const mb = bytes / (1024 * 1024);
    return mb.toFixed(2) + ' MiB';
  };

  const formatDuration = (ms: number) => {
    if (!ms) return '0m 0s';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${m}m ${s}s`;
  };

  const InfoRow = ({ label, value }: { label: string, value: React.ReactNode }) => (
    <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', padding: '0.75rem 0' }}>
      <div style={{ width: '180px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{label}</div>
      <div style={{ flex: 1, color: 'var(--text-primary)', fontSize: '0.9rem', fontWeight: 500, wordBreak: 'break-all' }}>{value}</div>
    </div>
  );

  return (
    <div 
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 100000,
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}
      onClick={onClose}
    >
      <div 
        style={{
          backgroundColor: '#121212', borderRadius: 'var(--radius-lg)',
          maxWidth: '600px', width: '90%', maxHeight: '90vh',
          display: 'flex', flexDirection: 'column',
          color: 'var(--text-primary)', fontFamily: 'var(--font-sans)',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)', overflow: 'hidden'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
          <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700 }}>{data.title || data.name}</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={24} />
          </button>
        </div>

        <div style={{ padding: '0 1.5rem', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading metadata...</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {data._type === 'album' ? (
                <>
                  <InfoRow label="Title" value={data.title} />
                  <InfoRow label="Artist" value={data.artist?.name || data.artistName || 'Unknown'} />
                  <InfoRow label="Release year" value={data.year || 'Unknown'} />
                  <InfoRow label="Genres" value={data.genres?.join(' • ') || 'None'} />
                  <InfoRow label="Total Tracks" value={data.tracks?.length || 0} />
                  <InfoRow label="Id" value={data.id} />
                </>
              ) : data._type === 'artist' ? (
                <>
                  <InfoRow label="Name" value={data.name} />
                  <InfoRow label="Total Albums" value={data.albums?.length || 0} />
                  <InfoRow label="Total Tracks" value={data.tracks?.length || 0} />
                  <InfoRow label="Id" value={data.id} />
                </>
              ) : data._type === 'playlist' ? (
                <>
                  <InfoRow label="Title" value={data.name || data.title} />
                  <InfoRow label="Duration" value={formatDuration(data.tracks?.reduce((a: number, t: any) => a + (t.duration || t.audioDuration || 0), 0) || 0)} />
                  <InfoRow label="Song count" value={data.tracks?.length || 0} />
                  <InfoRow label="Size" value={formatSize(data.tracks?.reduce((a: number, t: any) => a + (t.fileSize || 0), 0) || 0)} />
                  <InfoRow label="Owner" value={data.ownerUsername || data.user?.username || data.userId || 'admin'} />
                  <InfoRow label="Id" value={data.id} />
                </>
              ) : data._type === 'genre' || data._type === 'mix' ? (
                <>
                  <InfoRow label="Title" value={data.name || data.title} />
                  <InfoRow label="Duration" value={formatDuration(data.tracks?.reduce((a: number, t: any) => a + (t.duration || t.audioDuration || 0), 0) || 0)} />
                  <InfoRow label="Song count" value={data.tracks?.length || 0} />
                  <InfoRow label="Size" value={formatSize(data.tracks?.reduce((a: number, t: any) => a + (t.fileSize || 0), 0) || 0)} />
                  <InfoRow label="Id" value={data.id} />
                </>
              ) : data._type === 'local-album' ? (
                <>
                  <InfoRow label="Title" value={data.title} />
                  <InfoRow label="Artist" value={data.artistName || 'Unknown'} />
                  <InfoRow label="Release year" value={data.year || 'Unknown'} />
                  <InfoRow label="Genres" value={data.genre || 'None'} />
                  <InfoRow label="Total Tracks" value={data.trackCount || 0} />
                </>
              ) : (
                <>
                  <InfoRow label="Title" value={data.title} />
                  {data.filePath && (
                    <InfoRow 
                      label="Path" 
                      value={
                        <div>
                          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                            <button style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }} title="Copy path"><Copy size={16}/></button>
                            <button style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }} title="Open location"><ExternalLink size={16}/></button>
                          </div>
                          {data.filePath}
                        </div>
                      } 
                    />
                  )}
                  <InfoRow label="Album artist" value={data.albumArtist || (data.artists ? data.artists.join(', ') : '')} />
                  <InfoRow label="Artists" value={data.artists?.join(', ')} />
                  <InfoRow label="Album" value={data.album || data.albumTitle} />
                  <InfoRow label="Disc" value={data.discNumber || '1'} />
                  <InfoRow label="Track" value={data.trackNumber || '1'} />
                  <InfoRow label="Release year" value={data.year || ''} />
                  <InfoRow label="Genres" value={data.genres?.join(' • ')} />
                  <InfoRow label="Duration" value={formatDuration(data.audioDuration || data.duration)} />
                  <InfoRow label="Is compilation" value={<span style={{ color: 'var(--error)' }}>✕</span>} />
                  <InfoRow label="Codec" value={data.audioCodec || data.fileFormat} />
                  <InfoRow label="Bitrate" value={data.audioBitrate ? `${Math.round(data.audioBitrate / 1000)} kbps` : ''} />
                  <InfoRow label="Sample rate" value={data.audioSampleRate || ''} />
                  <InfoRow label="Bit depth" value={data.audioBitDepth || ''} />
                  <InfoRow label="Channels" value={data.audioChannels || ''} />
                  <InfoRow label="Size" value={formatSize(data.fileSize)} />
                  <InfoRow label="Play count" value={data.playCount !== undefined ? data.playCount : 0} />
                  {data._type !== 'local-track' && <InfoRow label="Id" value={data.id} />}
                  {data.composer && <InfoRow label="Composer" value={data.composer} />}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
