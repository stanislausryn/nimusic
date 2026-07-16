import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Play, Pause, MoreVertical } from 'lucide-react';
import type { HTML5PlayerEngine, PlaybackState } from '@nimusic/player';
import { api } from '../../api/client';
import { useAppContextMenu } from '../../hooks/useAppContextMenu';
import { usePlayContext } from '../../hooks/usePlayContext';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import './AllGenresView.css';

const GENRE_COLORS = [
  '#E11D48', '#C026D3', '#7C3AED', '#2563EB', '#059669', '#D97706', '#DC2626'
];

interface AllGenresViewProps {
  player: HTML5PlayerEngine;
  state: PlaybackState;
}

export const AllGenresView: React.FC<AllGenresViewProps> = ({ player, state }) => {
  const navigate = useNavigate();
  const { playGenre } = usePlayContext(player, state);
  const { showAlbumMenu, showGenreMenu } = useAppContextMenu(player);
  const [gridRef] = useAutoAnimate<HTMLDivElement>();

  const { data: genres, isLoading } = useQuery({
    queryKey: ['genres'],
    queryFn: async () => {
      const res = await api.client.get('/genres');
      return res.data;
    }
  });

  if (isLoading) {
    return <div className="nim-content mt-8">Loading genres...</div>;
  }

  return (
    <div className="nim-content all-genres-container">
      <h1 className="all-genres-title">All Genres</h1>
      
      <div className="all-genres-grid" ref={gridRef}>
        {genres?.filter((g: any) => g.genre && g.genre.trim() !== '').map((g: { genre: string, track_count: string }, idx: number) => (
          <div 
            key={g.genre} 
            className="genre-card"
            style={{ borderLeftColor: GENRE_COLORS[idx % GENRE_COLORS.length] }}
            onClick={() => navigate(`/genre/${encodeURIComponent(g.genre)}`)}
            onContextMenu={(e) => showGenreMenu(e, g.genre)}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span>{g.genre}</span>
              <span className="genre-card-meta">{g.track_count} tracks</span>
            </div>
            <div 
              className="nim-card-play-overlay orange-overlay"
              onClick={(e) => {
                e.stopPropagation();
                playGenre.mutate(g.genre);
              }}
            >
              {state.currentTrack?.context?.type === 'genre' && state.currentTrack?.context?.id === g.genre && (state.status === 'playing' || state.status === 'buffering') ? (
                <Pause size={24} fill="currentColor" stroke="none" />
              ) : (
                <Play size={24} fill="currentColor" stroke="none" />
              )}
            </div>
            <button 
              className="nim-card-menu-btn"
              style={{ top: '0.5rem', right: '0.5rem', bottom: 'auto' }}
              onClick={(e) => showGenreMenu(e, g.genre)}
            >
              <MoreVertical size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
