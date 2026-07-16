import { useNavigate } from 'react-router-dom';
import { api } from '../api';

export function useNavigateToArtist() {
  const navigate = useNavigate();

  const navigateToArtist = async (artistName: string) => {
    try {
      const res = await api.get(`/search?q=${encodeURIComponent(artistName)}`);
      const result = res.data.data;
      
      const exactMatch = result.artists?.find(
        (a: any) => a.name.toLowerCase() === artistName.toLowerCase()
      );
      
      if (exactMatch) {
        navigate(`/artist/${exactMatch.id}`);
      } else if (result.artists && result.artists.length > 0) {
        // Fallback to first result
        navigate(`/artist/${result.artists[0].id}`);
      } else {
        // Fallback to artists view if no artist found
        console.warn('No artist found for', artistName);
        navigate(`/artists`);
      }
    } catch (err) {
      console.error('Failed to navigate to artist', err);
      navigate(`/artists`);
    }
  };

  return navigateToArtist;
}
