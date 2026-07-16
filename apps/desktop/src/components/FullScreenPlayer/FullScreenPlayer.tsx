import React, { useEffect, useState, useRef } from 'react';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import { ChevronDown, Settings, Mic2 } from 'lucide-react';
import { getApiBaseUrl } from '../../api/client';
import { useInterpolatedProgress } from '../../hooks/useInterpolatedProgress';
import './FullScreenPlayer.css';

interface FullScreenPlayerProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
  isVisible: boolean;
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

const onlineLyricsCache = new Map<string, LrcLibResponse | null>();

export const FullScreenPlayer: React.FC<FullScreenPlayerProps> = ({ player, state, isVisible, onClose }) => {
  const [activeTab, setActiveTab] = useState<'queue' | 'lyrics'>('lyrics');
  const [progress] = useInterpolatedProgress(state);
  const [lyrics, setLyrics] = useState<LrcLibResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const [source, setSource] = useState<'online' | 'local'>(() => {
    return (localStorage.getItem('nimusic:lyrics_source') as 'online' | 'local') || 'online';
  });
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleSourceChange = (newSource: 'online' | 'local') => {
    setSource(newSource);
    localStorage.setItem('nimusic:lyrics_source', newSource);
    setShowSettings(false);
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

  // Fetch lyrics (using same logic as LyricsView)
  useEffect(() => {
    if (!state.currentTrack) return;
    
    let isMounted = true;
    const fetchLyrics = async () => {
      setLoading(true);
      setError(null);
      
      if (source === 'local') {
        try {
          const res = await fetch(`${getApiBaseUrl()}/api/v1/tracks/${state.currentTrack!.id}`);
          if (!res.ok) throw new Error('Failed to fetch track details');
          const json = await res.json();
          const trackData = json.data || json;
          const localLyrics = trackData.lyrics;
          if (localLyrics && localLyrics.content) {
            if (isMounted) {
              const data = {
                id: 0,
                trackName: state.currentTrack!.title,
                artistName: state.currentTrack!.artists?.[0] || '',
                albumName: '',
                duration: 0,
                instrumental: false,
                plainLyrics: !localLyrics.synced ? localLyrics.content : undefined,
                syncedLyrics: localLyrics.synced ? localLyrics.content : undefined
              };
              setLyrics(data as any);
            }
          } else {
            if (isMounted) {
              setLyrics(null);
              setError("No local lyrics found for this track. Please switch to Online Fetch.");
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
        
        let url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artistName)}&duration=${durationSec}`;
        let response = await fetch(url);
        
        if (response.ok) {
          const data = await response.json();
          onlineLyricsCache.set(cacheKey, data);
          if (isMounted) setLyrics(data);
          return;
        }
        
        url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artistName)}`;
        response = await fetch(url);
        
        if (response.ok) {
          const data = await response.json();
          onlineLyricsCache.set(cacheKey, data);
          if (isMounted) setLyrics(data);
          return;
        }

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
    if (activeLineIndex !== -1 && scrollRef.current && activeTab === 'lyrics') {
      const activeEl = scrollRef.current.children[activeLineIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeLineIndex, activeTab]);

  const queue = player.getQueue();
  const upNext = queue.slice(state.queueIndex + 1);

  const [shouldRender, setShouldRender] = useState(isVisible);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    let timer: any;
    if (isVisible) {
      setShouldRender(true);
      setIsClosing(false);
    } else if (shouldRender) {
      setIsClosing(true);
      timer = setTimeout(() => {
        setShouldRender(false);
      }, 400);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isVisible, shouldRender]);

  const handleClose = () => {
    onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isVisible) return;
      if (e.key === 'f' || e.key === 'F' || e.key === 'Escape') {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible]);

  if (!shouldRender) return null;

  return (
    <div className={`nim-fs-player ${isClosing ? 'closing' : ''}`}>
      <div 
        className="nim-fs-bg" 
        style={{ backgroundImage: state.currentTrack?.albumId ? `url(${getApiBaseUrl()}/api/v1/artwork/albums/${state.currentTrack.albumId})` : 'none' }}
      ></div>
      <div className="nim-fs-overlay"></div>

      <div className="nim-fs-topbar">
        <button className="nim-fs-icon-btn" onClick={handleClose} title="Close Fullscreen (F)">
          <ChevronDown size={32} />
        </button>
        <div className="nim-fs-settings-wrap" style={{ position: 'relative' }}>
          <button 
            className="nim-fs-icon-btn" 
            onClick={() => setShowSettings(!showSettings)}
            title="Settings"
          >
            <Settings size={28} />
          </button>
          {showSettings && (
            <div className="nim-fs-settings-popover" style={{
              position: 'absolute', right: 0, top: '100%', marginTop: '0.5rem',
              backgroundColor: '#222', borderRadius: '8px', padding: '1rem',
              boxShadow: '0 10px 30px rgba(0,0,0,0.5)', minWidth: '200px', zIndex: 10
            }}>
              <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#aaa', textTransform: 'uppercase' }}>Lyrics Source</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input style={{ accentColor: '#f97316' }} type="radio" name="lyrics-source" checked={source === 'online'} onChange={() => handleSourceChange('online')} />
                  <span>Online (LrcLib)</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input style={{ accentColor: '#f97316' }} type="radio" name="lyrics-source" checked={source === 'local'} onChange={() => handleSourceChange('local')} />
                  <span>Local (File tags)</span>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="nim-fs-content">
        {state.currentTrack ? (
          <>
            <div className="nim-fs-left">
              <div className="nim-fs-art-wrapper">
                <img 
                  className="nim-fs-art"
                  src={state.currentTrack.albumId ? `${getApiBaseUrl()}/api/v1/artwork/albums/${state.currentTrack.albumId}` : undefined} 
                  alt="Album Art" 
                />
              </div>
              <div className="nim-fs-info">
                <h1>{state.currentTrack.title}</h1>
                <h2>{state.currentTrack.artists.join(', ')}</h2>
                {state.currentTrack.album && <h3>{state.currentTrack.album}</h3>}
              </div>
            </div>

            <div className="nim-fs-right">
              <div className="nim-fs-tabs">
                <button 
                  className={`nim-fs-tab ${activeTab === 'queue' ? 'active' : ''}`}
                  onClick={() => setActiveTab('queue')}
                >
                  QUEUE
                </button>
                <button 
                  className={`nim-fs-tab ${activeTab === 'lyrics' ? 'active' : ''}`}
                  onClick={() => setActiveTab('lyrics')}
                >
                  LYRICS
                </button>
              </div>

              <div className="nim-fs-tab-content">
                {activeTab === 'lyrics' && (
                  <div className="nim-fs-lyrics">
                    {loading ? (
                      <div className="nim-fs-msg">Loading lyrics...</div>
                    ) : error ? (
                      <div className="nim-fs-msg">{error}</div>
                    ) : lyrics?.syncedLyrics ? (
                      <div className="nim-fs-lyrics-scroll" ref={scrollRef}>
                        {parsedLyrics.map((line, idx) => (
                          <div 
                            key={idx} 
                            className={`nim-fs-lyric-line ${idx === activeLineIndex ? 'active' : ''}`}
                            onClick={() => player.seek(line.time)}
                          >
                            {line.text || " "}
                          </div>
                        ))}
                      </div>
                    ) : lyrics?.plainLyrics ? (
                      <div className="nim-fs-lyrics-plain">
                        {lyrics.plainLyrics.split('\n').map((line, idx) => (
                          <div key={idx} className="nim-fs-lyric-line plain">{line || " "}</div>
                        ))}
                      </div>
                    ) : (
                      <div className="nim-fs-msg">No lyrics available.</div>
                    )}
                  </div>
                )}

                {activeTab === 'queue' && (
                  <div className="nim-fs-queue">
                    <div className="nim-fs-queue-list">
                      <div className="nim-fs-queue-section-title">Now Playing</div>
                      <div 
                        className="nim-fs-queue-item active"
                        onContextMenu={(e) => {
                          const customEvent = new CustomEvent('nimusic:show-context-menu', {
                            detail: {
                              event: e,
                              track: state.currentTrack,
                            }
                          });
                          window.dispatchEvent(customEvent);
                        }}
                      >
                        <img 
                          src={state.currentTrack.albumId ? `${getApiBaseUrl()}/api/v1/artwork/albums/${state.currentTrack.albumId}` : undefined}
                          className="nim-fs-queue-art"
                          alt=""
                        />
                        <div className="nim-fs-queue-meta">
                          <div className="nim-fs-queue-title">{state.currentTrack.title}</div>
                          <div className="nim-fs-queue-artist">{state.currentTrack.artists.join(', ')}</div>
                        </div>
                      </div>

                      {upNext.length > 0 && <div className="nim-fs-queue-section-title" style={{ marginTop: '2rem' }}>Up Next</div>}
                      {upNext.map((track, idx) => (
                        <div 
                          key={`${track.id}-${idx}`} 
                          className="nim-fs-queue-item"
                          onClick={() => player.playIndex(state.queueIndex + 1 + idx)}
                          onContextMenu={(e) => {
                            const customEvent = new CustomEvent('nimusic:show-context-menu', {
                              detail: {
                                event: e,
                                track: track,
                              }
                            });
                            window.dispatchEvent(customEvent);
                          }}
                        >
                          <img 
                            src={track.albumId ? `${getApiBaseUrl()}/api/v1/artwork/albums/${track.albumId}` : undefined}
                            className="nim-fs-queue-art"
                            alt=""
                          />
                          <div className="nim-fs-queue-meta">
                            <div className="nim-fs-queue-title">{track.title}</div>
                            <div className="nim-fs-queue-artist">{track.artists.join(', ')}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div style={{ margin: 'auto', textAlign: 'center', color: '#fff' }}>
            <Mic2 size={48} style={{ opacity: 0.5, marginBottom: '1rem' }} />
            <h2>No track playing</h2>
          </div>
        )}
      </div>
    </div>
  );
};
