import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Play, ArrowLeft } from 'lucide-react';
import { usePlayer } from '../App';
import { ActionMenu } from '../components/ActionMenu';
import { useGetInfo } from '../components/GetInfoContext';
import { useParams, useNavigate } from 'react-router-dom';

export const ArtistDetailView = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { showInfo } = useGetInfo();

  const { data: artistDetails, isLoading } = useQuery({
    queryKey: ['artist', id],
    queryFn: async () => {
      const res = await api.get(`/artists/${id}`);
      return res.data.data;
    },
    enabled: !!id
  });

  const handlePlayArtist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (artistDetails?.tracks?.length > 0) {
      player.clearQueue();
      player.addToQueue(artistDetails.tracks);
      player.play(artistDetails.tracks[0]);
    }
  };

  const handlePlayAlbum = async (e: React.MouseEvent, albumId: string) => {
    e.stopPropagation();
    try {
      const res = await api.get(`/albums/${albumId}`);
      const albumData = res.data.data;
      if (albumData?.tracks?.length > 0) {
        player.clearQueue();
        player.addToQueue(albumData.tracks);
        player.play(albumData.tracks[0]);
      }
    } catch(err) {
      console.error('Failed to play album', err);
    }
  };

  const handlePlayTracks = (tracks: any[], startIndex: number) => {
    if (tracks && tracks.length > 0) {
      player.clearQueue();
      player.addToQueue(tracks);
      player.play(tracks[startIndex]);
    }
  };

  if (isLoading) return <div style={{ padding: '20px' }}>Loading artist...</div>;
  if (!artistDetails) return <div style={{ padding: '20px' }}>Artist not found.</div>;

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
        <div style={{ display: 'flex', gap: '24px', marginBottom: '32px', alignItems: 'center' }}>
          <img 
            src={`/api/v1/artwork/artists/${artistDetails.id}`} 
            alt={artistDetails.name} 
            style={{ width: '200px', height: '200px', borderRadius: '50%', objectFit: 'cover', background: 'rgba(0,0,0,0.3)' }}
            onError={(e) => { e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="%23222"><circle cx="50" cy="50" r="50"/></svg>' }}
          />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '3rem', marginBottom: '16px' }}>{artistDetails.name}</h2>
            <div>
              <button 
                className="btn btn-primary" 
                onClick={(e) => handlePlayArtist(e)}
                style={{ padding: '12px 32px', borderRadius: '32px', fontWeight: 'bold' }}
              >
                Play
              </button>
              <div style={{ display: 'inline-block', marginLeft: '16px', background: 'rgba(255,255,255,0.1)', borderRadius: '50%' }}>
                <ActionMenu type="artist" item={artistDetails} onGetInfo={showInfo} />
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '24px' }}>
          <a href={`https://www.last.fm/music/${encodeURIComponent(artistDetails.name)}`} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white', textDecoration: 'none', background: '#D90000', padding: '0.5rem 1rem', borderRadius: '24px', fontSize: '0.85rem', fontWeight: 'bold' }}>
            Last.fm
          </a>
          <a href={`https://open.spotify.com/search/${encodeURIComponent(artistDetails.name)}/artists`} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white', textDecoration: 'none', background: '#1DB954', padding: '0.5rem 1rem', borderRadius: '24px', fontSize: '0.85rem', fontWeight: 'bold' }}>
            Spotify
          </a>
        </div>

        {artistDetails.description && (
          <div style={{ marginBottom: '40px', background: 'rgba(255,255,255,0.03)', padding: '24px', borderRadius: '16px' }}>
            <h3 style={{ marginBottom: '16px', color: 'rgba(255,255,255,0.7)', fontSize: '1.2rem' }}>About {artistDetails.name}</h3>
            <div style={{ color: 'rgba(255,255,255,0.6)', lineHeight: '1.6', whiteSpace: 'pre-wrap', maxWidth: '800px' }}>
              {artistDetails.description}
            </div>
          </div>
        )}

        {artistDetails.albums && artistDetails.albums.length > 0 && (
          <div style={{ marginBottom: '40px' }}>
            <h3 style={{ marginBottom: '16px', color: 'rgba(255,255,255,0.7)' }}>Albums</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '20px' }}>
              {artistDetails.albums.map((a: any) => (
                <div key={a.id} className="album-card" style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '12px', padding: '12px', cursor: 'pointer', transition: 'background 0.2s' }} onClick={() => navigate(`/album/${a.id}`)}>
                  <div style={{ width: '100%', aspectRatio: '1/1', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', marginBottom: '12px', position: 'relative' }}>
                    <img 
                      src={`/api/v1/artwork/albums/${a.id}`} 
                      alt={a.title} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }}
                      onError={(e) => { e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="%23222"><rect width="100" height="100"/></svg>' }}
                    />
                    <div className="album-play-overlay" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity 0.2s', borderRadius: '8px' }}>
                      <button className="btn-icon play-btn" style={{ background: 'var(--primary)', borderRadius: '50%', width: '48px', height: '48px', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} onClick={(e) => handlePlayAlbum(e, a.id)}>
                        <Play fill="black" stroke="black" size={24} style={{ marginLeft: '4px' }} />
                      </button>
                    </div>
                    <div style={{ position: 'absolute', top: '8px', right: '8px' }}>
                      <div style={{ background: 'rgba(0,0,0,0.6)', borderRadius: '50%', opacity: 0, transition: 'opacity 0.2s' }} className="album-ellipsis-overlay">
                        <ActionMenu type="album" item={a} onGetInfo={showInfo} />
                      </div>
                    </div>
                  </div>
                  <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.title}</div>
                  <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.5)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.year || 'Unknown Year'}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {artistDetails.tracks && artistDetails.tracks.length > 0 ? (
          <div>
            <h3 style={{ marginBottom: '16px', color: 'rgba(255,255,255,0.7)' }}>Popular Tracks</h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}></th>
                  <th>Title</th>
                  <th>Album</th>
                  <th>Time</th>
                  <th style={{ width: '50px' }}></th>
                </tr>
              </thead>
              <tbody>
                {artistDetails.tracks.map((t: any, idx: number) => (
                  <tr key={t.id}>
                    <td>
                      <button 
                        className="btn btn-icon" 
                        onClick={() => handlePlayTracks(artistDetails.tracks, idx)}
                      >
                        <Play size={16} />
                      </button>
                    </td>
                    <td>{t.title}</td>
                    <td>{t.album}</td>
                    <td>{t.audioDuration ? `${Math.floor(t.audioDuration / 60000)}:${String(Math.floor((t.audioDuration % 60000) / 1000)).padStart(2, '0')}` : '0:00'}</td>
                    <td style={{ position: 'relative' }}>
                      <ActionMenu type="track" item={t} onGetInfo={showInfo} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div>No tracks available.</div>
        )}
      </div>
    </div>
  );
};
