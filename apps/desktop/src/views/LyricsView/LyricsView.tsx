import React, { useEffect, useState, useRef } from 'react';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import { Mic2, Maximize2 } from 'lucide-react';
import './LyricsView.css';
import { getApiBaseUrl } from '../../api/client';
import { useInterpolatedProgress } from '../../hooks/useInterpolatedProgress';

interface LyricsViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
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

const onlineLyricsCache = new Map<string, LrcLibResponse | null>();

export const LyricsView: React.FC<LyricsViewProps> = ({ player, state }) => {
  const [progress] = useInterpolatedProgress(state);
  const [lyrics, setLyrics] = useState<LrcLibResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const [source, setSource] = useState<'online' | 'local'>(() => {
    return (localStorage.getItem('nimusic:lyrics_source') as 'online' | 'local') || 'online';
  });
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleSourceChange = (newSource: 'online' | 'local') => {
    setSource(newSource);
    localStorage.setItem('nimusic:lyrics_source', newSource);
  };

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
    if (!state.currentTrack) return;
    
    let isMounted = true;
    const fetchLyrics = async () => {
      setLoading(true);
      setError(null);
      
      if (source === 'local') {
        try {
          // Fetch the full track record from the server to get embedded lyrics
          const baseUrl = getApiBaseUrl();
          const res = await fetch(`${baseUrl}/api/v1/tracks/${state.currentTrack!.id}`);
          if (!res.ok) throw new Error('Failed to fetch track details');
          const json = await res.json();
          const trackData = json.data || json;
          const localLyrics = trackData.lyrics;
          if (localLyrics && localLyrics.content) {
            if (isMounted) {
              setLyrics({
                syncedLyrics: localLyrics.synced ? localLyrics.content : undefined,
                plainLyrics: !localLyrics.synced ? localLyrics.content : undefined,
              } as any);
            }
          } else {
            if (isMounted) {
              setLyrics(null);
              setError("No local lyrics found for this track. Please switch to Online Fetch or add lyrics to the file.");
            }
          }
        } catch (err) {
          if (isMounted) {
            setLyrics(null);
            setError("Failed to fetch local lyrics from server.");
          }
        }
        if (isMounted) setLoading(false);
        return;
      }

      try {
        const cacheKey = state.currentTrack!.id;
        if (onlineLyricsCache.has(cacheKey)) {
          const cached = onlineLyricsCache.get(cacheKey);
          if (isMounted) {
            setLyrics(cached || null);
            if (!cached) setError("No lyrics found for this track.");
          }
          if (isMounted) setLoading(false);
          return;
        }

        const { title, artists, duration } = state.currentTrack!;
        const durationSec = Math.floor(duration / 1000);
        const artistName = artists?.[0] || '';
        
        // Try exact match with duration first
        let url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artistName)}&duration=${durationSec}`;
        let response = await fetch(url);
        
        if (response.ok) {
          const data: LrcLibResponse = await response.json();
          onlineLyricsCache.set(cacheKey, data);
          if (isMounted) setLyrics(data);
          return;
        }
        
        // Fallback without duration
        url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artistName)}`;
        response = await fetch(url);
        
        if (response.ok) {
          const data: LrcLibResponse = await response.json();
          onlineLyricsCache.set(cacheKey, data);
          if (isMounted) setLyrics(data);
          return;
        }

        // Last resort: search endpoint for fuzzy matching
        url = `https://lrclib.net/api/search?q=${encodeURIComponent(`${artistName} ${title}`)}`;
        response = await fetch(url);
        if (response.ok) {
          const results = await response.json();
          if (results?.length > 0) {
            onlineLyricsCache.set(cacheKey, results[0]);
            if (isMounted) setLyrics(results[0]);
            return;
          }
        }

        onlineLyricsCache.set(cacheKey, null);
        if (isMounted) {
          setLyrics(null);
          setError("No lyrics found for this track.");
        }
      } catch (err) {
        console.error(err);
        if (isMounted) setError("Failed to fetch lyrics.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchLyrics();
    return () => { isMounted = false; };
  }, [state.currentTrack, source]);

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
    if (activeLineIndex !== -1 && scrollRef.current) {
      const activeEl = scrollRef.current.children[activeLineIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeLineIndex]);

  if (!state.currentTrack) {
    return (
      <div className="lyrics-empty">
        <Mic2 size={48} className="lyrics-empty-icon" />
        <h2>No track playing</h2>
        <p>Play a track to view its lyrics.</p>
      </div>
    );
  }

  return (
    <div className="lyrics-container">
      <div className="lyrics-header">
        <div 
          className="lyrics-album-art"
          style={{ 
            backgroundImage: state.currentTrack.albumId ? `url(${getApiBaseUrl()}/api/v1/artwork/albums/${state.currentTrack.albumId})` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center'
          }}
        ></div>
        <div className="lyrics-meta">
          <h1>{state.currentTrack.title}</h1>
          <h2>{state.currentTrack.artists.join(', ')}</h2>
          <div className="lyrics-source-toggle">
            <button 
              className={`toggle-btn ${source === 'online' ? 'active' : ''}`} 
              onClick={() => handleSourceChange('online')}
            >
              Online Fetch
            </button>
            <button 
              className={`toggle-btn ${source === 'local' ? 'active' : ''}`} 
              onClick={() => handleSourceChange('local')}
            >
              Local File
            </button>
          </div>
        </div>
      </div>

      <div className="lyrics-content">
        {loading ? (
          <div className="lyrics-loading">Loading lyrics...</div>
        ) : error ? (
          <div className="lyrics-error">{error}</div>
        ) : lyrics?.syncedLyrics ? (
          <div className="lyrics-scroll-container" ref={scrollRef}>
            {parsedLyrics.map((line, idx) => (
              <div 
                key={idx} 
                className={`lyrics-line ${idx === activeLineIndex ? 'active' : ''} ${idx < activeLineIndex ? 'passed' : ''}`}
                onClick={() => player.seek(line.time)}
              >
                {line.text || "♪"}
              </div>
            ))}
          </div>
        ) : lyrics?.plainLyrics ? (
          <div className="lyrics-plain">
            {lyrics.plainLyrics.split('\n').map((line, idx) => (
              <div key={idx} className="lyrics-line plain">{line || " "}</div>
            ))}
          </div>
        ) : (
          <div className="lyrics-error">No lyrics available.</div>
        )}
      </div>
      
      <button 
        className="lyrics-maximize-btn"
        onClick={() => window.dispatchEvent(new Event('toggle-fullscreen'))}
        title="Full Screen (F)"
      >
        <Maximize2 size={24} />
      </button>
    </div>
  );
};
