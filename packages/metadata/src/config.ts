import type { MetadataConfig } from '@nimusic/types';

export const DEFAULT_CONFIG: MetadataConfig = {
  artistSeparators: ['/', ';', ',', '&', ' feat. ', ' ft. '],
  genreSeparators: ['/', ';', ','],
  unknownArtist: 'Unknown Artist',
  unknownAlbum: 'Unknown Album',
  parseTimeoutMs: 10000,
  preserveRawTags: false,
};
