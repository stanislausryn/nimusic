import React from 'react';
import { X, Play, Trash2 } from 'lucide-react';
import { usePlayer } from '../App';

interface QueuePanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QueuePanel: React.FC<QueuePanelProps> = ({ isOpen, onClose }) => {
  const { player, state } = usePlayer();
  const queue = player.getQueue();
  const currentIndex = state.queueIndex;

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, right: 0, bottom: '80px', width: '350px',
      background: 'var(--bg-elevated, #222)', borderLeft: '1px solid rgba(255,255,255,0.1)',
      zIndex: 100, display: 'flex', flexDirection: 'column',
      boxShadow: '-4px 0 16px rgba(0,0,0,0.5)',
      transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
      transition: 'transform 0.3s ease'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Queue</h3>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn-icon" onClick={() => player.clearQueue()} title="Clear Queue"><Trash2 size={18} /></button>
          <button className="btn-icon" onClick={onClose}><X size={20} /></button>
        </div>
      </div>
      
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {queue.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'rgba(255,255,255,0.5)' }}>Queue is empty</div>
        ) : (
          queue.map((track: any, idx: number) => (
            <div 
              key={`${track.id}-${idx}`}
              style={{
                display: 'flex', alignItems: 'center', padding: '8px 16px', gap: '12px',
                background: currentIndex === idx ? 'rgba(255,255,255,0.1)' : 'transparent',
                cursor: 'pointer'
              }}
              onClick={() => {
                player.play(track);
              }}
              className="queue-item"
            >
              <div style={{ width: '40px', height: '40px', background: 'rgba(0,0,0,0.3)', borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
                <img src={`/api/v1/artwork/albums/${track.albumId}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <div style={{ fontWeight: currentIndex === idx ? 'bold' : 'normal', color: currentIndex === idx ? 'var(--primary)' : 'white', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                  {track.title}
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                  {track.artists?.join(', ')}
                </div>
              </div>
              {currentIndex === idx && <Play size={14} color="var(--primary)" />}
            </div>
          ))
        )}
      </div>
      <style>{`
        .queue-item:hover { background: rgba(255,255,255,0.05) !important; }
      `}</style>
    </div>
  );
};
