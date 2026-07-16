import React, { useEffect, useState, useRef } from 'react';
import { X } from 'lucide-react';
import { usePlayer } from '../App';
import { useInterpolatedProgress } from '../hooks/useInterpolatedProgress';

interface LyricsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

interface LrcLibResponse {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string;
  syncedLyrics: string;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({ isOpen, onClose }) => {
  const { player, state } = usePlayer();
  const [progress] = useInterpolatedProgress(state);
  const track = state.currentTrack;
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [lyrics, setLyrics] = useState<LrcLibResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);

  const parsedLyrics = React.useMemo(() => {
    if (!lyrics?.syncedLyrics) return [];
    const lines = lyrics.syncedLyrics.split('\n');
    return lines.map(line => {
      const match = line.match(/^\[(\d{2,}):(\d{2}(?:\.\d+)?)\](.*)/);
      if (match) {
        const minutes = parseInt(match[1] || '0', 10);
        const seconds = parseFloat(match[2] || '0');
        const text = (match[3] || '').trim();
        return { time: (minutes * 60 + seconds) * 1000, text };
      }
      return null;
    }).filter(Boolean) as { time: number, text: string }[];
  }, [lyrics]);

  useEffect(() => {
    if (!track) return;
    
    let isMounted = true;
    const fetchLyrics = async () => {
      setLoading(true);
      setError(null);
      try {
        const { title, artists, duration } = track;
        const durationSec = Math.floor(duration / 1000);
        const artistName = artists?.[0] || '';
        let url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artistName)}&duration=${durationSec}`;
        
        let response = await fetch(url);
        if (response.status === 404) {
          // Fallback without duration
          url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artistName)}`;
          response = await fetch(url);
        }
        
        if (response.status === 404) {
          if (isMounted) {
            setLyrics(null);
            setError("No lyrics found for this track.");
          }
          return;
        }
        if (!response.ok) throw new Error("Failed to fetch lyrics");
        
        const data: LrcLibResponse = await response.json();
        if (isMounted) setLyrics(data);
      } catch (err) {
        console.error(err);
        if (isMounted) setError("Failed to fetch lyrics.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchLyrics();
    return () => { isMounted = false; };
  }, [track]);

  useEffect(() => {
    if (!parsedLyrics.length) return;
    
    const currentMs = progress;
    let currentLine = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      const currentItem = parsedLyrics[i];
      if (currentItem && currentMs >= currentItem.time) {
        currentLine = i;
      } else {
        break;
      }
    }
    setActiveLineIndex(currentLine);
  }, [progress, parsedLyrics]);

  useEffect(() => {
    if (activeLineIndex !== -1 && containerRef.current) {
      const activeEl = containerRef.current.children[activeLineIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeLineIndex]);

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, right: 0, bottom: '80px', width: '400px',
      background: 'var(--bg-elevated, #222)', borderLeft: '1px solid rgba(255,255,255,0.1)',
      zIndex: 100, display: 'flex', flexDirection: 'column',
      boxShadow: '-4px 0 16px rgba(0,0,0,0.5)',
      transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
      transition: 'transform 0.3s ease'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Lyrics</h3>
        <button className="btn-icon" onClick={onClose}><X size={20} /></button>
      </div>
      
      <div ref={containerRef} style={{ flex: 1, overflowY: 'auto', padding: '24px', fontSize: '1.2rem', lineHeight: '2' }}>
        {!track ? (
          <div style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginTop: '40px' }}>No track playing</div>
        ) : loading ? (
          <div style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginTop: '40px' }}>Loading lyrics...</div>
        ) : error ? (
          <div style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginTop: '40px' }}>{error}</div>
        ) : lyrics?.syncedLyrics ? (
          <div style={{ textAlign: 'center' }}>
            {parsedLyrics.map((line, idx) => (
              <div 
                key={idx} 
                style={{ 
                  marginBottom: '8px', 
                  color: idx === activeLineIndex ? 'var(--accent-primary, #1ed760)' : 'rgba(255,255,255,0.5)',
                  fontWeight: idx === activeLineIndex ? 'bold' : 'normal',
                  transform: idx === activeLineIndex ? 'scale(1.05)' : 'scale(1)',
                  transition: 'all 0.3s ease',
                  cursor: 'pointer'
                }}
                onClick={() => player.seek(line.time)}
              >
                {line.text || "♪"}
              </div>
            ))}
          </div>
        ) : lyrics?.plainLyrics ? (
          <div style={{ whiteSpace: 'pre-wrap', textAlign: 'center', color: 'rgba(255,255,255,0.8)' }}>
            {lyrics.plainLyrics}
          </div>
        ) : (
          <div style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginTop: '40px' }}>
            No lyrics available for {track.title}
          </div>
        )}
      </div>
    </div>
  );
};
