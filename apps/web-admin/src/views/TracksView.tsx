import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Play, Search } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useNavigateToArtist } from '../hooks/useNavigateToArtist';
import { useGetInfo } from '../components/GetInfoContext';
import { useNavigate } from 'react-router-dom';

export const TracksView = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const { showInfo } = useGetInfo();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const navigateToArtist = useNavigateToArtist();
  
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: tracks, isLoading } = useQuery({
    queryKey: ['tracks-all', debouncedQuery],
    queryFn: async () => {
      if (debouncedQuery) {
        const res = await api.get(`/search?q=${encodeURIComponent(debouncedQuery)}`);
        return res.data.data.tracks || [];
      } else {
        const res = await api.get('/tracks?limit=100');
        return res.data.data || res.data;
      }
    }
  });

  const handlePlayTracks = (tracksList: any[], startIndex: number) => {
    if (tracksList && tracksList.length > 0) {
      player.clearQueue();
      player.addToQueue(tracksList);
      player.play(tracksList[startIndex]);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px', gap: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '24px' }}>Tracks</h2>
        <div style={{ position: 'relative', width: '300px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.4)' }} />
          <input 
            type="text" 
            placeholder="Search tracks..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{ width: '100%', padding: '10px 10px 10px 40px', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', color: 'white' }}
          />
        </div>
      </div>

      {isLoading ? (
        <div>Loading tracks...</div>
      ) : tracks?.length > 0 ? (
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '40px' }}></th>
              <th>Title</th>
              <th>Artist</th>
              <th>Album</th>
              <th>Time</th>
              <th style={{ width: '50px' }}></th>
            </tr>
          </thead>
          <tbody>
            {tracks.map((t: any, idx: number) => (
              <tr key={t.id}>
                <td>
                  <button 
                    className="btn btn-icon" 
                    onClick={() => handlePlayTracks(tracks, idx)}
                  >
                    <Play size={16} />
                  </button>
                </td>
                <td>{t.title}</td>
                <td>
                  <span style={{ cursor: 'pointer' }} onClick={() => navigateToArtist(t.artists?.[0] || t.albumArtist || 'Unknown Artist')}>
                    {t.artists?.join(', ') || t.albumArtist}
                  </span>
                </td>
                <td>
                  <span style={{ cursor: 'pointer' }} onClick={() => navigate(`/album/${t.albumId}`)}>
                    {t.album}
                  </span>
                </td>
                <td>{t.audioDuration ? `${Math.floor(t.audioDuration / 60000)}:${String(Math.floor((t.audioDuration % 60000) / 1000)).padStart(2, '0')}` : '0:00'}</td>
                <td style={{ position: 'relative' }}>
                  <ActionMenu type="track" item={t} onGetInfo={showInfo} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div style={{ textAlign: 'center', padding: '40px', color: 'rgba(255,255,255,0.4)' }}>
          No tracks found.
        </div>
      )}
    </div>
  );
};
