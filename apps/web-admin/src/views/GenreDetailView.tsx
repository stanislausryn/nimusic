import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Play, ArrowLeft, Library } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useGetInfo } from '../components/GetInfoContext';
import { useParams, useNavigate } from 'react-router-dom';

export const GenreDetailView = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { showInfo } = useGetInfo();

  const { data: genreDetails, isLoading } = useQuery({
    queryKey: ['genre', id],
    queryFn: async () => {
      const res = await api.get(`/genres/${id}`);
      return res.data.data || res.data;
    },
    enabled: !!id
  });

  const handlePlayGenre = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (genreDetails?.tracks?.length > 0) {
      player.clearQueue();
      player.addToQueue(genreDetails.tracks);
      player.play(genreDetails.tracks[0]);
    }
  };

  const handlePlayTracks = (tracks: any[], startIndex: number) => {
    if (tracks && tracks.length > 0) {
      player.clearQueue();
      player.addToQueue(tracks);
      player.play(tracks[startIndex]);
    }
  };

  if (isLoading) return <div style={{ padding: '20px' }}>Loading genre...</div>;
  if (!genreDetails) return <div style={{ padding: '20px' }}>Genre not found.</div>;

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
          <div style={{ width: '200px', height: '200px', borderRadius: '12px', background: 'linear-gradient(135deg, var(--accent-primary) 0%, #2a2a2a 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Library size={64} color="white" opacity={0.5} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>{genreDetails.name}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem', color: 'rgba(255,255,255,0.8)', marginBottom: '16px' }}>
              <span>{genreDetails.tracks?.length || 0} songs</span>
            </div>
            <div>
              <button 
                className="btn btn-primary" 
                onClick={(e) => handlePlayGenre(e)}
                style={{ padding: '12px 32px', borderRadius: '32px', fontWeight: 'bold' }}
              >
                Play
              </button>
            </div>
          </div>
        </div>

        {genreDetails.tracks && genreDetails.tracks.length > 0 ? (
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
              {genreDetails.tracks.map((t: any, idx: number) => (
                <tr key={t.id + '-' + idx}>
                  <td style={{ color: 'rgba(255,255,255,0.5)' }}>{idx + 1}</td>
                  <td>
                    <button 
                      className="btn btn-icon" 
                      onClick={() => handlePlayTracks(genreDetails.tracks, idx)}
                    >
                      <Play size={16} />
                    </button>
                  </td>
                  <td>{t.title}</td>
                  <td>{t.artists?.join(', ') || t.albumArtist || 'Unknown Artist'}</td>
                  <td>{t.audioDuration ? `${Math.floor(t.audioDuration / 60000)}:${String(Math.floor((t.audioDuration % 60000) / 1000)).padStart(2, '0')}` : '0:00'}</td>
                  <td style={{ position: 'relative' }}>
                    <ActionMenu type="track" item={t} onGetInfo={showInfo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div>No tracks in this genre.</div>
        )}
      </div>
    </div>
  );
};
