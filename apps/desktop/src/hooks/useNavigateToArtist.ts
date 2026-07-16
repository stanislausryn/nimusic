import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';

export function useNavigateToArtist() {
  const navigate = useNavigate();

  const navigateToArtist = async (artistName: string) => {
    try {
      const result = await api.search(artistName);
      const exactMatch = result.artists?.find(
        (a: any) => a.name.toLowerCase() === artistName.toLowerCase()
      );
      if (exactMatch) {
        navigate(`/artist/${exactMatch.id}`);
      } else if (result.artists && result.artists.length > 0) {
        // Fallback to first result
        navigate(`/artist/${result.artists[0].id}`);
      } else {
        // Fallback to search view if no artist found
        navigate(`/search?q=${encodeURIComponent(artistName)}`);
      }
    } catch (err) {
      console.error('Failed to navigate to artist', err);
      navigate(`/search?q=${encodeURIComponent(artistName)}`);
    }
  };

  return navigateToArtist;
}
