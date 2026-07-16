import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Play, ArrowLeft } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useGetInfo } from '../components/GetInfoContext';
import { useParams, useNavigate } from 'react-router-dom';

export const AlbumDetailView = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { showInfo } = useGetInfo();

  const { data: albumDetails, isLoading } = useQuery({
    queryKey: ['album', id],
    queryFn: async () => {
      const res = await api.get(`/albums/${id}`);
      return res.data.data;
    },
    enabled: !!id
  });

  const handlePlayAlbum = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (albumDetails?.tracks?.length > 0) {
      player.clearQueue();
      player.addToQueue(albumDetails.tracks);
      player.play(albumDetails.tracks[0]);
    }
  };

  const handlePlayTracks = (tracks: any[], startIndex: number) => {
    if (tracks && tracks.length > 0) {
      player.clearQueue();
      player.addToQueue(tracks);
      player.play(tracks[startIndex]);
    }
  };

  if (isLoading) return <div style={{ padding: '20px' }}>Loading album...</div>;
  if (!albumDetails) return <div style={{ padding: '20px' }}>Album not found.</div>;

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
          <img 
            src={`/api/v1/artwork/albums/${albumDetails.id}`} 
            alt={albumDetails.title} 
            style={{ width: '200px', height: '200px', borderRadius: '12px', objectFit: 'cover', background: 'rgba(0,0,0,0.3)' }}
            onError={(e) => { e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="%23222"><rect width="100" height="100"/></svg>' }}
          />
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>{albumDetails.title}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem', color: 'rgba(255,255,255,0.8)', marginBottom: '16px' }}>
              {albumDetails.artistId && (
                <img 
                  src={`/api/v1/artwork/artists/${albumDetails.artistId}`} 
                  alt={albumDetails.artistName}
                  style={{ width: '24px', height: '24px', borderRadius: '50%', objectFit: 'cover' }} 
                  onError={(e) => { e.currentTarget.style.display = 'none'; }} 
                />
              )}
              <span style={{ cursor: 'pointer', fontWeight: 'bold' }} onClick={() => navigate(`/artist/${albumDetails.artistId}`)}>
                {albumDetails.artistName || albumDetails.tracks?.[0]?.albumArtist || 'Unknown Artist'}
              </span>
              {albumDetails.year && (
                <>
                  <span>•</span>
                  <span>{albumDetails.year}</span>
                </>
              )}
              <span>•</span>
              <span>{albumDetails.tracks?.length || 0} songs</span>
            </div>
            <div>
              <button 
                className="btn btn-primary" 
                onClick={(e) => handlePlayAlbum(e)}
                style={{ padding: '12px 32px', borderRadius: '32px', fontWeight: 'bold' }}
              >
                Play
              </button>
              <div style={{ display: 'inline-block', marginLeft: '16px', background: 'rgba(255,255,255,0.1)', borderRadius: '50%' }}>
                <ActionMenu type="album" item={albumDetails} onGetInfo={showInfo} />
              </div>
            </div>
          </div>
        </div>

        {albumDetails.tracks && albumDetails.tracks.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th style={{ width: '40px' }}></th>
                <th>Title</th>
                <th>Artist</th>
                <th>Time</th>
                <th style={{ width: '50px' }}></th>
              </tr>
            </thead>
            <tbody>
              {albumDetails.tracks.map((t: any, idx: number) => (
                <tr key={t.id}>
                  <td style={{ color: 'rgba(255,255,255,0.5)' }}>{t.trackNumber || idx + 1}</td>
                  <td>
                    <button 
                      className="btn btn-icon" 
                      onClick={() => handlePlayTracks(albumDetails.tracks, idx)}
                    >
                      <Play size={16} />
                    </button>
                  </td>
                  <td>{t.title}</td>
                  <td>{t.artists?.join(', ') || t.albumArtist || albumDetails.artistName}</td>
                  <td>{t.audioDuration ? `${Math.floor(t.audioDuration / 60000)}:${String(Math.floor((t.audioDuration % 60000) / 1000)).padStart(2, '0')}` : '0:00'}</td>
                  <td style={{ position: 'relative' }}>
                    <ActionMenu type="track" item={t} onGetInfo={showInfo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div>No tracks in this album.</div>
        )}
      </div>
    </div>
  );
};
