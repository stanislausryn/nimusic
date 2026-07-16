import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, MoreHorizontal, FolderOpen, RefreshCw, Search } from 'lucide-react';
import type { HTML5PlayerEngine, PlaybackState, Track } from '@nimusic/player';
import { useLocalFiles } from '../../hooks/useLocalFiles';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { invoke } from '@tauri-apps/api/core';
import './LocalFilesView.css';

interface LocalFilesViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const LocalFilesView: React.FC<LocalFilesViewProps> = ({ player, state }) => {
  const navigate = useNavigate();
  const { albums, isScanning, scanProgress, rescan } = useLocalFiles();
  const { showLocalAlbumMenu } = useAppContextMenu(player);
  
  // Store cover arts locally in state since they are loaded async
  const [coverArts, setCoverArts] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const loadCovers = async () => {
      const newCovers: Record<string, string> = { ...coverArts };
      let changed = false;
      for (const album of albums) {
        if (album.coverArtPath && !newCovers[album.albumKey]) {
          try {
            const b64 = await invoke<string>('read_cover_art', { path: album.coverArtPath });
            newCovers[album.albumKey] = b64;
            changed = true;
          } catch (e) {
            console.error('Failed to load cover for', album.title, e);
          }
        }
      }
      if (changed) {
        setCoverArts(newCovers);
      }
    };
    loadCovers();
  }, [albums]);

  const handlePlayAlbum = (album: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (album.tracks.length === 0) return;
    
    // Check if currently playing this album
    const isPlayingNoContext = !state.currentTrack?.context && state.currentTrack?.albumId === album.albumKey;
    const isPlayingContext = state.currentTrack?.context?.type === 'local-album' && state.currentTrack?.context?.id === album.albumKey;
    
    if ((isPlayingNoContext || isPlayingContext) && (state.status === 'playing' || state.status === 'buffering')) {
      player.pause();
      return;
    }
    
    const mappedTracks: Track[] = album.tracks.map((t: any) => ({
      id: btoa(encodeURIComponent(t.filePath)),
      title: t.title,
      artists: t.artists,
      album: album.title,
      albumId: album.albumKey,
      duration: t.durationMs,
      filePath: t.filePath,
      context: { type: 'local-album', id: album.albumKey }
    }));
    
    player.clearQueue();
    player.addToQueue(mappedTracks);
    player.play(mappedTracks[0]);
  };

  const filteredAlbums = albums.filter(album => 
    album.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (album.artistName && album.artistName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <>
      <header className="nim-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <FolderOpen size={24} color="var(--accent-primary)" />
          <h1>Local Files</h1>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={16} color="var(--text-secondary)" style={{ position: 'absolute', left: '10px' }} />
            <input 
              type="text" 
              placeholder="Search local files..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-full)',
                padding: '6px 16px 6px 32px',
                color: 'var(--text-primary)',
                fontSize: '0.9rem',
                outline: 'none',
                width: '200px'
              }}
            />
          </div>

          {isScanning && (
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              {scanProgress}
            </span>
          )}
          <button 
            className="nim-icon-btn" 
            onClick={rescan} 
            disabled={isScanning}
            title="Rescan directories"
            style={{ opacity: isScanning ? 0.5 : 1, animation: isScanning ? 'spin 2s linear infinite' : 'none' }}
          >
            <RefreshCw size={20} />
          </button>
        </div>
      </header>
      
      <div className="nim-content">
        {albums.length === 0 && !isScanning && (
          <div style={{ textAlign: 'center', marginTop: '4rem', color: 'var(--text-secondary)' }}>
            <FolderOpen size={48} style={{ opacity: 0.5, marginBottom: '1rem' }} />
            <h3 style={{ marginBottom: '0.5rem' }}>No Local Files Found</h3>
            <p style={{ maxWidth: '400px', margin: '0 auto', fontSize: '0.9rem' }}>
              Add directories in Settings and click the Rescan button to load your local music library.
            </p>
          </div>
        )}
        
        {filteredAlbums.length > 0 && (
          <div className="nim-grid">
            {filteredAlbums.map((album) => {
              const isPlayingNoContext = !state.currentTrack?.context && state.currentTrack?.albumId === album.albumKey;
              const isPlayingContext = state.currentTrack?.context?.type === 'local-album' && state.currentTrack?.context?.id === album.albumKey;
              const isPlaying = (isPlayingNoContext || isPlayingContext) && (state.status === 'playing' || state.status === 'buffering');
              
              return (
                <div 
                  key={album.albumKey} 
                  className="nim-grid-card"
                  onClick={() => navigate(`/local-album/${encodeURIComponent(album.albumKey)}`)}
                  onContextMenu={(e) => showLocalAlbumMenu(e, album)}
                >
                  <div className="nim-card-image-wrapper">
                    <div 
                      className="nim-card-image-placeholder"
                      style={{ 
                        backgroundImage: coverArts[album.albumKey] ? `url(${coverArts[album.albumKey]})` : undefined,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundColor: coverArts[album.albumKey] ? 'transparent' : 'var(--bg-elevated)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {!coverArts[album.albumKey] && <FolderOpen size={32} color="var(--text-secondary)" opacity={0.5} />}
                    </div>
                    <div 
                      className="nim-card-play-overlay"
                      onClick={(e) => handlePlayAlbum(album, e)}
                    >
                      {isPlaying ? (
                        <Pause size={24} fill="currentColor" stroke="none" />
                      ) : (
                        <Play size={24} fill="currentColor" stroke="none" />
                      )}
                    </div>
                  </div>
                  <div className="nim-card-title">{album.title}</div>
                  <div className="nim-card-subtitle">{album.artistName || 'Unknown Artist'}</div>
  
                  <button 
                    className="nim-card-menu-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      showLocalAlbumMenu(e, album);
                    }}
                  >
                    <MoreHorizontal size={18} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        
        {albums.length > 0 && filteredAlbums.length === 0 && (
          <div style={{ textAlign: 'center', marginTop: '4rem', color: 'var(--text-secondary)' }}>
            <Search size={48} style={{ opacity: 0.5, marginBottom: '1rem' }} />
            <h3 style={{ marginBottom: '0.5rem' }}>No Matches Found</h3>
            <p style={{ maxWidth: '400px', margin: '0 auto', fontSize: '0.9rem' }}>
              No local albums or artists match "{searchQuery}".
            </p>
          </div>
        )}
      </div>
      
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
};
