import { useMutation } from '@tanstack/react-query';
import { api } from '../api/client';
import type { HTML5PlayerEngine, PlaybackState, Track } from '@nimusic/player';

let isFetching = false;

export const usePlayContext = (player: HTML5PlayerEngine, state: PlaybackState) => {

  const playAlbum = useMutation({
    mutationFn: async (albumId: string) => {
      if (isFetching) return;
      isFetching = true;
      try {
        const isPlayingContext = state.currentTrack?.context?.type === 'album' && state.currentTrack?.context?.id === albumId;
        const isPlayingNoContext = !state.currentTrack?.context && state.currentTrack?.albumId === albumId;
        const isPlaying = (isPlayingContext || isPlayingNoContext) && (state.status === 'playing' || state.status === 'buffering');
        if (isPlaying) {
          player.pause();
          return;
        }
        if ((isPlayingContext || isPlayingNoContext) && state.status !== 'playing' && state.status !== 'buffering') {
          player.resume();
          return;
        }
      
      // Fetch album tracks
      const res = await api.getAlbum(albumId);
      if (!res.tracks || res.tracks.length === 0) return;
      
      const mappedTracks: Track[] = res.tracks.map((t: any) => ({
        id: t.id,
        title: t.title,
        artists: Array.isArray(t.artists) ? t.artists : [res.artistName || 'Unknown Artist'],
        album: res.title,
        albumId: res.id,
        duration: t.audioDuration || 0,
        filePath: 'dummy',
        context: { type: 'album', id: albumId }
      }));
      player.clearQueue();
      player.addToQueue(mappedTracks);
      player.play(mappedTracks[0]);
      } finally {
        isFetching = false;
      }
    }
  });

  const playArtist = useMutation({
    mutationFn: async (artist: { id: string, name: string }) => {
      if (isFetching) return;
      isFetching = true;
      try {
        const isPlayingContext = state.currentTrack?.context?.type === 'artist' && state.currentTrack?.context?.id === artist.id;
        const isPlayingNoContext = !state.currentTrack?.context && state.currentTrack?.artists?.includes(artist.name);
        const isPlaying = (isPlayingContext || isPlayingNoContext) && (state.status === 'playing' || state.status === 'buffering');
        if (isPlaying) {
          player.pause();
          return;
        }
        if ((isPlayingContext || isPlayingNoContext) && state.status !== 'playing' && state.status !== 'buffering') {
          player.resume();
          return;
        }

      const res = await api.getArtist(artist.id);
      if (!res.tracks || res.tracks.length === 0) return;
      
      const mappedTracks: Track[] = res.tracks.map((t: any) => ({
        id: t.id,
        title: t.title,
        artists: Array.isArray(t.artists) ? t.artists : [res.name],
        album: t.album || 'Unknown Album',
        albumId: t.albumId,
        duration: t.audioDuration || 0,
        filePath: 'dummy',
        context: { type: 'artist', id: artist.id }
      }));
      player.clearQueue();
      player.addToQueue(mappedTracks);
      player.play(mappedTracks[0]);
      } finally {
        isFetching = false;
      }
    }
  });

  const playGenre = useMutation({
    mutationFn: async (genreName: string) => {
      if (isFetching) return;
      isFetching = true;
      try {
        const res = await api.client.get(`/genres/${encodeURIComponent(genreName)}`);
        const genreData = res.data;
        if (!genreData || !genreData.tracks || genreData.tracks.length === 0) return;

        const isPlayingContext = state.currentTrack?.context?.type === 'genre' && state.currentTrack?.context?.id === genreName;
        const isPlaying = isPlayingContext && (state.status === 'playing' || state.status === 'buffering');
        if (isPlaying) {
          player.pause();
          return;
        }
        if (isPlayingContext && state.status !== 'playing' && state.status !== 'buffering') {
          player.resume();
          return;
        }

      const mappedTracks: Track[] = genreData.tracks.map((t: any) => ({
        id: t.id,
        title: t.title,
        artists: t.artists || ['Unknown Artist'],
        album: t.album || 'Unknown Album',
        albumId: t.albumId,
        duration: t.audioDuration || 0,
        filePath: 'dummy',
        context: { type: 'genre', id: genreName }
      }));
      player.clearQueue();
      player.addToQueue(mappedTracks);
      player.play(mappedTracks[0]);
      } finally {
        isFetching = false;
      }
    }
  });

  return { playAlbum, playArtist, playGenre };
};
