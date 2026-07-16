import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Play, ArrowLeft, Trash2, ListMusic } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useGetInfo } from '../components/GetInfoContext';
import { useParams, useNavigate } from 'react-router-dom';

export const PlaylistDetailView = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { showInfo } = useGetInfo();

  const { data: playlistDetails, isLoading, refetch } = useQuery({
    queryKey: ['playlist', id],
    queryFn: async () => {
      const res = await api.get(`/playlists/${id}`);
      return res.data.data || res.data;
    },
    enabled: !!id
  });

  const handlePlayPlaylist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (playlistDetails?.tracks?.length > 0) {
      player.clearQueue();
      player.addToQueue(playlistDetails.tracks);
      player.play(playlistDetails.tracks[0]);
    }
  };

  const handlePlayTracks = (tracks: any[], startIndex: number) => {
    if (tracks && tracks.length > 0) {
      player.clearQueue();
      player.addToQueue(tracks);
      player.play(tracks[startIndex]);
    }
  };

  const handleRemoveTrack = async (position: number) => {
    if (!id) return;
    try {
      await api.delete(`/playlists/${id}/position/${position}`);
      refetch();
    } catch (err) {
      console.error('Failed to remove track', err);
    }
  };

  if (isLoading) return <div style={{ padding: '20px' }}>Loading playlist...</div>;
  if (!playlistDetails) return <div style={{ padding: '20px' }}>Playlist not found.</div>;

  return (
    <div style={{ padding: '20px' }}>
      <button 
        className="btn" 
        onClick={() => navigate(-1)}
        style={{ marginBottom: '20px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
      >
        <ArrowLeft size={16} /> Back
      </button>

      <div>
        <div style={{ display: 'flex', gap: '24px', marginBottom: '32px' }}>
          <div 
            style={{ 
              width: '200px', 
              height: '200px', 
              borderRadius: '12px', 
              flexShrink: 0, 
              position: 'relative', 
              overflow: 'hidden',
              background: playlistDetails.artworkPath 
                ? `url(/api/v1/artwork/playlists/${playlistDetails.id}) center/cover`
                : playlistDetails.firstTrackAlbumId
                  ? `url(/api/v1/artwork/albums/${playlistDetails.firstTrackAlbumId}) center/cover`
                  : 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)'
            }}
          >
            {!playlistDetails.artworkPath && !playlistDetails.firstTrackAlbumId && (
              <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ListMusic size={64} color="white" opacity={0.5} />
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', flex: 1, minWidth: 0 }}>
            <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>{playlistDetails.name}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem', color: 'rgba(255,255,255,0.8)', marginBottom: '16px' }}>
              <span>{playlistDetails.description || 'Playlist'}</span>
              <span>•</span>
              <span>{playlistDetails.tracks?.length || 0} songs</span>
            </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button 
                  className="btn btn-primary" 
                  onClick={(e) => handlePlayPlaylist(e)}
                  style={{ padding: '12px 32px', borderRadius: '32px', fontWeight: 'bold' }}
                >
                  Play
                </button>
                <div style={{ position: 'relative' }}>
                  <ActionMenu type="playlist" item={playlistDetails} onGetInfo={showInfo} />
                </div>
              </div>
          </div>
        </div>

        {playlistDetails.tracks && playlistDetails.tracks.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th style={{ width: '40px' }}></th>
                <th>Title</th>
                <th>Artist</th>
                <th>Time</th>
                <th style={{ width: '50px' }}></th>
                <th style={{ width: '50px' }}></th>
              </tr>
            </thead>
            <tbody>
              {playlistDetails.tracks.map((t: any, idx: number) => (
                <tr key={t.id + '-' + idx}>
                  <td style={{ color: 'rgba(255,255,255,0.5)' }}>{idx + 1}</td>
                  <td>
                    <button 
                      className="btn btn-icon" 
                      onClick={() => handlePlayTracks(playlistDetails.tracks, idx)}
                    >
                      <Play size={16} />
                    </button>
                  </td>
                  <td>{t.title}</td>
                  <td>{t.artists?.join(', ') || t.albumArtist || 'Unknown Artist'}</td>
                  <td>{t.audioDuration ? `${Math.floor(t.audioDuration / 60000)}:${String(Math.floor((t.audioDuration % 60000) / 1000)).padStart(2, '0')}` : '0:00'}</td>
                  <td>
                    <button 
                      className="btn btn-icon" 
                      onClick={() => handleRemoveTrack(idx)}
                      title="Remove from playlist"
                    >
                      <Trash2 size={16} color="rgba(255,255,255,0.4)" />
                    </button>
                  </td>
                  <td style={{ position: 'relative' }}>
                    <ActionMenu type="track" item={t} onGetInfo={showInfo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div>No tracks in this playlist.</div>
        )}
      </div>
    </div>
  );
};
