import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Library, Settings, Search, Plus, ListMusic, ChevronDown, ChevronRight, FolderOpen } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { api, getApiBaseUrl } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import type { HTML5PlayerEngine } from '@nimusic/player';
import { useSettings } from '../../hooks/useSettings';
import './Sidebar.css';

interface SidebarProps {
  player?: HTML5PlayerEngine;
}

export const Sidebar: React.FC<SidebarProps> = ({ player }) => {
  const [playlistsExpanded, setPlaylistsExpanded] = useState(true);
  const queryClient = useQueryClient();
  const location = useLocation();
  const { showPlaylistMenu } = useAppContextMenu(player || {} as HTML5PlayerEngine);
  const { settings } = useSettings();

  const { data: playlists } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const res = await api.client.get('/playlists');
      // Fetch details for each playlist to get the first track's cover
      const detailedPlaylists = await Promise.all(
        res.data.map(async (p: any) => {
          try {
            const detailRes = await api.client.get(`/playlists/${p.id}`);
            const tracks = detailRes.data.data?.tracks || detailRes.data.tracks || [];
            const firstTrack = tracks[0];
            return {
              ...p,
              firstTrackAlbumId: firstTrack?.albumId
            };
          } catch (e) {
            return p;
          }
        })
      );
      return detailedPlaylists;
    }
  });

  const createPlaylist = useMutation({
    mutationFn: async () => {
      const name = `My Playlist #${(playlists?.length || 0) + 1}`;
      const res = await api.client.post('/playlists', { name });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });
  return (
    <aside className="nim-sidebar">
      <div className="nim-sidebar-brand" data-tauri-drag-region>
        <h2 data-tauri-drag-region>Nimusic</h2>
      </div>
      
      <nav className="nim-sidebar-nav">
        <NavLink to="/home" className={({ isActive }) => `nim-nav-item ${isActive ? 'active' : ''}`}>
          <Home size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => `nim-nav-item ${isActive ? 'active' : ''}`}>
          <Search size={20} />
          <span>Search</span>
        </NavLink>
        <NavLink to="/library" className={({ isActive }) => `nim-nav-item ${isActive ? 'active' : ''}`}>
          <Library size={20} />
          <span>Library</span>
        </NavLink>
        <NavLink to="/genres" className={({ isActive }) => `nim-nav-item ${isActive ? 'active' : ''}`}>
          <ListMusic size={20} />
          <span>Genres</span>
        </NavLink>

        <NavLink to="/favorites/tracks" className={`nim-nav-item ${location.pathname.startsWith('/favorites') ? 'active' : ''}`}>
          <Heart size={20} />
          <span>Favorites</span>
        </NavLink>
        
        {settings.localFilesEnabled && (
          <NavLink to="/local-files" className={({ isActive }) => `nim-nav-item ${isActive ? 'active' : ''}`}>
            <FolderOpen size={20} />
            <span>Local Files</span>
          </NavLink>
        )}
        
        <div className="nim-sidebar-section">
          <div className="nim-sidebar-section-header">
            <div 
              className="nim-sidebar-section-title"
              onClick={() => setPlaylistsExpanded(!playlistsExpanded)}
            >
              <span>Playlists</span>
            </div>
            <div className="nim-sidebar-section-actions">
              <button 
                className="nim-icon-btn" 
                onClick={() => createPlaylist.mutate()}
                title="Create Playlist"
              >
                <Plus size={16} />
              </button>
              <button 
                className="nim-icon-btn"
                onClick={() => setPlaylistsExpanded(!playlistsExpanded)}
              >
                {playlistsExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
            </div>
          </div>
          
          {playlistsExpanded && (
            <div className="nim-sidebar-playlists">
              {playlists?.filter((p: any) => !p.id.startsWith('liked-songs')).map((p: any) => (
                <NavLink 
                  key={p.id} 
                  to={`/playlist/${p.id}`} 
                  className={({ isActive }) => `nim-nav-item small ${isActive ? 'active' : ''}`}
                  onContextMenu={(e) => showPlaylistMenu(e, p)}
                >
                  {p.artworkPath || p.firstTrackAlbumId ? (
                    <img 
                      src={p.artworkPath ? `${getApiBaseUrl()}/api/v1/artwork/playlists/${p.id}` : `${getApiBaseUrl()}/api/v1/artwork/albums/${p.firstTrackAlbumId}`} 
                      alt="" 
                      style={{ width: 20, height: 20, borderRadius: 4, objectFit: 'cover' }} 
                    />
                  ) : (
                    <ListMusic size={20} />
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </nav>

      <div className="nim-sidebar-footer">
        <NavLink to="/settings" className={({ isActive }) => `nim-nav-item ${isActive ? 'active' : ''}`}>
          <Settings size={20} />
          <span>Settings</span>
        </NavLink>
      </div>
    </aside>
  );
};
