import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useNavigate } from 'react-router-dom';
import { Play } from 'lucide-react';
import { usePlayer } from '../App';


const GENRE_COLORS = [
  '#E11D48', '#C026D3', '#7C3AED', '#2563EB', '#059669', '#D97706', '#DC2626'
];

export const GenresView = () => {
  const navigate = useNavigate();
  const { player } = usePlayer();

  const { data: genres, isLoading } = useQuery({
    queryKey: ['genres'],
    queryFn: async () => {
      const res = await api.get('/genres');
      return res.data.data || res.data;
    }
  });

  const handlePlayGenre = async (e: React.MouseEvent, genreName: string) => {
    e.stopPropagation();
    try {
      const res = await api.get(`/genres/${encodeURIComponent(genreName)}`);
      const tracks = res.data.data?.tracks || [];
      if (tracks.length > 0) {
        player.clearQueue();
        player.addToQueue(tracks);
        player.play(tracks[0]);
      }
    } catch (err) {
      console.error('Failed to play genre', err);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px', gap: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '24px' }}>Genres</h2>
      </div>

      {isLoading ? (
        <div>Loading genres...</div>
      ) : genres?.length > 0 ? (
        <div className="genres-grid">
          {genres.filter((g: any) => g.genre && g.genre.trim() !== '').map((g: any, idx: number) => (
            <div 
              key={g.id} 
              className="genre-card" 
              style={{ borderLeftColor: GENRE_COLORS[idx % GENRE_COLORS.length] }}
              onClick={() => navigate(`/genre/${encodeURIComponent(g.genre)}`)}
            >
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
                <span style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.genre}</span>
                <span className="genre-card-meta">{g.track_count} tracks</span>
              </div>
              
              <div 
                className="genre-play-overlay"
                onClick={(e) => handlePlayGenre(e, g.genre)}
              >
                <Play fill="currentColor" stroke="currentColor" size={20} style={{ marginLeft: '4px' }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '40px', color: 'rgba(255,255,255,0.4)' }}>
          No genres found.
        </div>
      )}
    </div>
  );
};
