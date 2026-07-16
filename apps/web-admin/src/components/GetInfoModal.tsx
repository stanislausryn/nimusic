import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { api } from '../api';

interface GetInfoModalProps {
  type: 'track' | 'album' | 'artist' | 'playlist';
  item: any;
  onClose: () => void;
  onNavigate?: (type: 'album' | 'artist', id: string) => void;
}

export const GetInfoModal: React.FC<GetInfoModalProps> = ({ type, item, onClose, onNavigate }) => {
  const [details, setDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        let endpoint = '';
        if (type === 'track') endpoint = `/tracks/${item.id}`;
        else if (type === 'album') endpoint = `/albums/${item.id}`;
        else if (type === 'artist') endpoint = `/artists/${item.id}`;
        else if (type === 'playlist') endpoint = `/playlists/${item.id}`;

        const res = await api.get(endpoint);
        setDetails(type === 'playlist' ? res.data : res.data.data);
      } catch (err) {
        console.error('Failed to fetch details', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [type, item.id]);

  const renderField = (label: string, value: React.ReactNode) => {
    if (value == null || value === '') return null;
    return (
      <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.1)', padding: '8px 0' }}>
        <div style={{ width: '120px', color: 'rgba(255,255,255,0.5)', fontWeight: 500 }}>{label}</div>
        <div style={{ flex: 1, wordBreak: 'break-all' }}>{value}</div>
      </div>
    );
  };

  const formatSize = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }} onClick={onClose}>
      <div style={{
        background: 'var(--bg-elevated, #222)',
        width: '500px', maxWidth: '90vw',
        maxHeight: '90vh', overflowY: 'auto',
        borderRadius: '12px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.8)',
        display: 'flex', flexDirection: 'column'
      }} onClick={(e) => e.stopPropagation()}>
        
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{item.title || item.name}</h2>
          <button className="btn-icon" onClick={onClose}><X size={20} /></button>
        </div>

        <div style={{ padding: '24px' }}>
          {loading ? (
            <div>Loading info...</div>
          ) : details ? (
            <div style={{ fontSize: '14px' }}>
              {type === 'track' && (
                <>
                  {renderField('Title', details.title)}
                  {renderField('Artist', (details.artistId || details.artists?.length) && onNavigate ? (
                    <a href="#" style={{ color: 'var(--primary)', textDecoration: 'none' }} onClick={(e) => { e.preventDefault(); onClose(); onNavigate('artist', details.artistId || (Array.isArray(details.artists) ? details.artists[0] : null)); }}>
                      {Array.isArray(details.artists) ? details.artists.join(', ') : details.artists}
                    </a>
                  ) : (Array.isArray(details.artists) ? details.artists.join(', ') : details.artists))}
                  {renderField('Album', details.albumId && onNavigate ? (
                    <a href="#" style={{ color: 'var(--primary)', textDecoration: 'none' }} onClick={(e) => { e.preventDefault(); onClose(); onNavigate('album', details.albumId); }}>
                      {details.album}
                    </a>
                  ) : details.album)}
                  {renderField('Year', details.year)}
                  {renderField('Track #', details.trackNumber)}
                  {renderField('Disc #', details.discNumber)}
                  {renderField('Genre', Array.isArray(details.genres) ? details.genres.join(', ') : details.genres)}
                  <div style={{ margin: '16px 0', fontWeight: 'bold' }}>File Metadata</div>
                  {renderField('Format', details.fileFormat?.toUpperCase())}
                  {renderField('Codec', details.audioCodec)}
                  {renderField('Bitrate', details.audioBitrate ? `${Math.round(details.audioBitrate / 1000)} kbps` : null)}
                  {renderField('Sample Rate', details.audioSampleRate ? `${details.audioSampleRate} Hz` : null)}
                  {renderField('Bit Depth', details.audioBitDepth ? `${details.audioBitDepth}-bit` : null)}
                  {renderField('Channels', details.audioChannels)}
                  {renderField('Size', formatSize(details.fileSize))}
                  {renderField('Path', details.filePath)}
                </>
              )}
              {type === 'album' && (
                <>
                  {renderField('Title', details.title)}
                  {renderField('Artist', details.artistId && onNavigate ? (
                    <a href="#" style={{ color: 'var(--primary)', textDecoration: 'none' }} onClick={(e) => { e.preventDefault(); onClose(); onNavigate('artist', details.artistId); }}>
                      {details.artistName || details.artist?.name}
                    </a>
                  ) : (details.artistName || details.artist?.name))}
                  {renderField('Year', details.year)}
                  {renderField('Genres', Array.isArray(details.genres) ? details.genres.join(', ') : details.genres)}
                  {renderField('Tracks', details.tracks?.length || 0)}
                  {renderField('Total Time', details.tracks ? `${Math.floor(details.tracks.reduce((acc: number, t: any) => acc + (t.duration || t.audioDuration || 0), 0) / 60000)} mins` : null)}
                  {renderField('Id', details.id)}
                </>
              )}
              {type === 'artist' && (
                <>
                  {renderField('Name', details.name)}
                  {renderField('Albums', details.albums?.length || 0)}
                  {renderField('Tracks', details.tracks?.length || 0)}
                  {renderField('Id', details.id)}
                </>
              )}
            </div>
          ) : (
            <div>Failed to load details.</div>
          )}
          {details && type === 'playlist' && (
            <div style={{ fontSize: '14px', marginTop: type === 'playlist' ? '0' : '16px' }}>
              {renderField('Name', details.name)}
              {renderField('Description', details.description)}
              {renderField('Tracks', details.tracks?.length || 0)}
              {renderField('Total Time', details.tracks ? `${Math.floor(details.tracks.reduce((acc: number, t: any) => acc + (t.duration || t.audioDuration || 0), 0) / 60000)} mins` : null)}
              {renderField('Created At', details.createdAt ? new Date(details.createdAt).toLocaleString() : null)}
              {renderField('Id', details.id)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
