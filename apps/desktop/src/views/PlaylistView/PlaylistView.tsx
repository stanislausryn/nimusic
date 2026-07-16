import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Pause, Clock, ListMusic, MoreVertical, Edit3, Trash2, Camera, X, Heart, MoreHorizontal } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { api } from '../../api/client';
import type { HTML5PlayerEngine, Track, PlaybackState } from '@nimusic/player';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import './PlaylistView.css';

interface PlaylistViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const PlaylistView: React.FC<PlaylistViewProps> = ({ player, state }) => {
  const { id } = useParams<{ id: string }>();
  const { showTrackMenu, showPlaylistMenu } = useAppContextMenu(player);
  const queryClient = useQueryClient();
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [tracks, setTracks] = useState<any[]>([]);

  const { data: playlist, isLoading } = useQuery({
    queryKey: ['playlist', id],
    queryFn: async () => {
      const res = await api.client.get(`/playlists/${id}`);
      return res.data;
    },
    enabled: !!id
  });

  React.useEffect(() => {
    if (playlist?.tracks) {
      setTracks(playlist.tracks);
    }
  }, [playlist]);

  const reorderPlaylist = useMutation({
    mutationFn: async (newTracks: any[]) => {
      const trackIds = newTracks.map(t => t.id);
      await api.client.put(`/playlists/${id}/tracks`, { trackIds });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlist', id] });
    }
  });

  // Drag handlers removed in favor of @hello-pangea/dnd

  if (isLoading) {
    return <div className="nim-content" style={{ padding: '2rem' }}>Loading playlist...</div>;
  }

  if (!playlist) {
    return <div className="nim-content" style={{ padding: '2rem' }}>Playlist not found.</div>;
  }

  // Determine if this playlist is currently playing — only if started FROM this playlist
  const isPlayingContext = state.currentTrack?.context?.type === 'playlist' && state.currentTrack?.context?.id === id;
  const isPlayingPlaylist = isPlayingContext && (state.status === 'playing' || state.status === 'buffering');

  const handlePlayAll = () => {
    if (!playlist.tracks || playlist.tracks.length === 0) return;
    if (isPlayingPlaylist) {
      player.pause();
      return;
    }
    if (isPlayingContext && state.status !== 'playing') {
      player.resume();
      return;
    }
    const mappedTracks: Track[] = playlist.tracks.map((t: any) => ({
      id: t.id,
      title: t.title,
      artists: t.artists || ['Unknown Artist'],
      album: t.albumTitle || t.album || 'Unknown Album',
      albumId: t.albumId,
      duration: t.duration,
      filePath: 'dummy',
      context: { type: 'playlist', id: id! }
    }));
    player.clearQueue();
    player.addToQueue(mappedTracks);
    player.play(mappedTracks[0]);
  };

  const totalDuration = playlist.tracks?.reduce((acc: number, t: any) => acc + (t.duration || 0), 0) || 0;
  const hours = Math.floor(totalDuration / 1000 / 60 / 60);
  const minutes = Math.floor((totalDuration / 1000 / 60) % 60);

  return (
    <div className="nim-content playlist-view">
      <div className="playlist-header">
        <div 
          className="playlist-cover"
          style={{
            background: playlist.artworkPath 
              ? `url(http://localhost:3000/api/v1/artwork/playlists/${playlist.id}?v=${playlist.updatedAt || playlist.createdAt || '1'}) center/cover`
              : (playlist.tracks && playlist.tracks.length > 0 && playlist.tracks[0].albumId)
                ? `url(http://localhost:3000/api/v1/artwork/albums/${playlist.tracks[0].albumId}) center/cover`
                : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)',
            position: 'relative'
          }}
        >
          {!playlist.artworkPath && !(playlist.tracks && playlist.tracks.length > 0 && playlist.tracks[0].albumId) && <ListMusic size={64} color="rgba(255,255,255,0.5)" />}
        </div>
        <div className="playlist-info">
          <span className="playlist-type">PLAYLIST</span>
          <h1 className="playlist-title">{playlist.name}</h1>
          <p className="playlist-desc">{playlist.description}</p>
          <div className="playlist-meta">
            <span>{playlist.tracks?.length || 0} songs</span>
            {totalDuration > 0 && <span> • {hours > 0 ? `${hours} hr ` : ''}{minutes} min</span>}
          </div>
        </div>
      </div>

      <div className="playlist-actions">
        <button className="play-all-btn" onClick={handlePlayAll}>
          {isPlayingPlaylist ? (
            <Pause size={24} fill="currentColor" stroke="none" />
          ) : (
            <Play size={24} fill="currentColor" stroke="none" />
          )}
        </button>
        <button 
          className="artist-icon-btn" 
          onClick={(e) => showPlaylistMenu(e, playlist)}
          style={{ 
            color: 'var(--text-secondary)',
            background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.5rem',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
        >
          <MoreVertical size={28} />
        </button>
        <button 
          className={`btn-secondary ${isEditingOrder ? 'active' : ''}`}
          onClick={() => setIsEditingOrder(!isEditingOrder)}
          style={{ padding: '0.5rem 1rem', borderRadius: '24px', marginLeft: 'auto', border: isEditingOrder ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)', background: isEditingOrder ? 'rgba(var(--accent-primary-rgb), 0.1)' : 'transparent', color: isEditingOrder ? 'var(--accent-primary)' : 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Edit3 size={16} />
          {isEditingOrder ? 'Done Editing Order' : 'Edit Track Order'}
        </button>
      </div>

      <div className="track-list-header">
        <div style={{ width: '40px', flexShrink: 0, color: 'var(--text-secondary)' }}>#</div>
        <div style={{ flex: 1.2, minWidth: 0 }}>Title</div>
        <div style={{ flex: 1, minWidth: 0 }}>Album</div>
        <div style={{ width: '120px', flexShrink: 0, textAlign: 'right' }}><Clock size={16} /></div>
      </div>

      <DragDropContext 
        onDragEnd={(result) => {
          if (!isEditingOrder || !result.destination) return;
          const { source, destination } = result;
          if (source.index === destination.index) return;

          const newTracks = Array.from(tracks);
          const [moved] = newTracks.splice(source.index, 1);
          newTracks.splice(destination.index, 0, moved);

          setTracks(newTracks);
          reorderPlaylist.mutate(newTracks);
        }}
      >
        <Droppable droppableId="playlist-tracks">
          {(provided) => (
            <div 
              className="track-list"
              {...provided.droppableProps}
              ref={provided.innerRef}
            >
              {tracks.map((track: any, index: number) => (
                <Draggable 
                  key={track.id + index} 
                  draggableId={track.id + index} 
                  index={index}
                  isDragDisabled={!isEditingOrder}
                >
                  {(provided, snapshot) => (
                    <div 
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      className={`track-row ${isEditingOrder ? 'editing' : ''}`}
                      onClick={() => {
                        if (isEditingOrder) return; // Don't play if we're trying to drag
                        const t: Track = {
                          id: track.id,
                          title: track.title,
                          artists: track.artists || ['Unknown Artist'],
                          album: track.albumTitle || track.album || 'Unknown Album',
                          albumId: track.albumId,
                          duration: track.duration,
                          filePath: 'dummy'
                        };
                        player.addToQueue([t]);
                        player.play(t);
                      }}
                      onContextMenu={(e) => showTrackMenu(e, track, { playlistId: id!, position: index })}
                      style={{ 
                        padding: '0.75rem 1rem',
                        userSelect: isEditingOrder ? 'none' : 'auto',
                        ...provided.draggableProps.style,
                        ...(snapshot.isDragging ? { background: 'var(--bg-elevated)', boxShadow: '0 4px 12px rgba(0,0,0,0.3)' } : {})
                      } as any}
                    >
                      <div className="col-hash" style={{ width: '40px', flexShrink: 0, textAlign: 'right', paddingRight: '1.5rem', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>
                        {isEditingOrder ? (
                          <div 
                            className="track-drag-handle" 
                            style={{ cursor: 'grab', padding: '4px', display: 'inline-block' }}
                            {...provided.dragHandleProps}
                          >
                            ≡
                          </div>
                        ) : (
                          <>
                            <span className="track-index">{index + 1}</span>
                            <span className="track-play-btn">
                              <Play size={16} fill="currentColor" stroke="currentColor" />
                            </span>
                            {state.currentTrack?.id === track.id && <div className="track-playing-indicator" />}
                          </>
                        )}
                      </div>
                      <div className="col-title" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1.2, minWidth: 0, overflow: 'hidden' }}>
                        {track.albumId && (
                          <div 
                            style={{ 
                              width: '40px', height: '40px', borderRadius: '4px', flexShrink: 0,
                              backgroundImage: `url(http://localhost:3000/api/v1/artwork/albums/${track.albumId})`,
                              backgroundSize: 'cover', backgroundPosition: 'center'
                            }}
                          ></div>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                          <span className="track-title" style={{ color: state.currentTrack?.id === track.id ? 'var(--accent-primary)' : 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {track.title}
                          </span>
                          <span className="track-artist" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.artists?.join(', ')}</span>
                        </div>
                      </div>
                      <div className="col-album" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '1rem' }}>{track.albumTitle || track.album || 'Unknown Album'}</div>
                      <div className="col-duration" style={{ width: '120px', flexShrink: 0, textAlign: 'right', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
                        <button className="nim-icon-btn action-btn"><Heart size={16} /></button>
                        <span>
                          {Math.floor((track.duration || 0) / 1000 / 60)}:
                          {Math.floor(((track.duration || 0) / 1000) % 60).toString().padStart(2, '0')}
                        </span>
                        <button 
                          className="nim-track-menu-btn action-btn"
                          style={{ marginLeft: '0.5rem' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            showTrackMenu(e, track, { playlistId: id! });
                          }}
                        >
                          <MoreVertical size={16} />
                        </button>
                      </div>
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>


    </div>
  );
};


