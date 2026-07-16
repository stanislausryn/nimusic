import type { IAudioMetadata } from 'music-metadata';
import type { TrackMetadata, MetadataConfig, ScanEvent } from '@nimusic/types';
import { parse } from 'node:path';

/**
 * Splits a string into an array based on provided separators.
 */
function splitMultiValue(value: string | string[] | undefined, separators: string[]): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap(v => splitMultiValue(v, separators));
  
  // Replace all separators with a unique token, then split
  let processed = value;
  for (const sep of separators) {
    processed = processed.split(sep).join('|||');
  }
  
  return processed
    .split('|||')
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
}

/**
 * Normalizes raw music-metadata output into Nimusic's canonical TrackMetadata schema.
 */
export function normalizeMetadata(
  raw: IAudioMetadata, 
  scanEvent: ScanEvent,
  config: MetadataConfig
): TrackMetadata {
  const { common, format } = raw;
  const fileName = parse(scanEvent.filePath).name;

  // Title fallback
  const title = common.title ? common.title.trim() : fileName;

  // Artists fallback and splitting
  let artists = splitMultiValue(common.artists || common.artist, config.artistSeparators);
  if (artists.length === 0) {
    artists = [config.unknownArtist];
  }

  // Album fallback
  const album = common.album ? common.album.trim() : config.unknownAlbum;

  // Genre mapping and filtering
  const genreMap: Record<string, string> = {
    'electropop': 'Electro Pop',
    'kpop': 'K-Pop',
    'k-pop': 'K-Pop',
    'jpop': 'J-Pop',
    'j-pop': 'J-Pop',
    'hiphop': 'Hip Hop',
    'hip-hop': 'Hip Hop',
    'rnb': 'R&B',
    'r&b': 'R&B',
    'rock&roll': 'Rock & Roll',
    'rock and roll': 'Rock & Roll'
  };
  
  const weirdGenres = ['darth vader', 'unknown', 'none', 'n/a', 'undefined', 'test'];

  const rawGenres = splitMultiValue(common.genre, config.genreSeparators);
  const genres = rawGenres
    .map(g => {
      const lower = g.toLowerCase().trim();
      return genreMap[lower] ? genreMap[lower] : g.trim();
    })
    .filter(g => !weirdGenres.includes(g.toLowerCase()));

  // Year parsing
  let year: number | null = null;
  if (common.year) {
    year = common.year;
  } else if (common.date) {
    const match = common.date.match(/^\d{4}/);
    if (match) year = parseInt(match[0], 10);
  }

  // Audio info
  const duration = format.duration ? Math.floor(format.duration * 1000) : 0;
  
  let replayGain: TrackMetadata['replayGain'] = null;
  const rg = (common as any).replaygain;
  if (rg) {
    replayGain = {
      trackGain: rg.track?.gain ?? null,
      trackPeak: rg.track?.peak ?? null,
      albumGain: rg.album?.gain ?? null,
      albumPeak: rg.album?.peak ?? null,
    };
  }

  let finalLyrics: { synced: boolean, content: string } | null = null;
    
  if (common.lyrics && common.lyrics.length > 0) {
    const content = (common.lyrics[0] as any).syncText 
      ? (common.lyrics[0] as any).syncText.map((s: any) => `[${s.timestamp}] ${s.text}`).join('\n') 
      : (common.lyrics[0] as any).text || common.lyrics[0];
      
    const hasLrcTimestamps = /^\[\d{2}:\d{2}(?:\.\d{2,3})?\]/m.test(content);
    
    finalLyrics = {
      synced: ((common.lyrics[0] as any).syncText !== undefined) || hasLrcTimestamps,
      content: content
    };
  } else if (raw.native) {
    for (const formatKey of Object.keys(raw.native)) {
      const tags = (raw.native as any)[formatKey];
      if (Array.isArray(tags)) {
        for (const tag of tags) {
          const id = (tag.id || '').toString().toUpperCase().replace(/[^A-Z]/g, '');
          if (id === 'LYRICS' || id === 'UNSYNCEDLYRICS' || id === 'SYNCEDLYRICS' || id === 'LRC') {
            let val = tag.value;
            if (Array.isArray(val)) {
                val = val.map((v: any) => typeof v === 'string' ? v.trim() : v).join('\n');
            }
            const stringVal = (typeof val === 'string' ? val : '').trim();
            
            if (stringVal) {
              const hasLrcTimestamps = /^\[\d{2}:\d{2}(?:\.\d{2,3})?\]/m.test(stringVal);
              finalLyrics = {
                synced: id === 'SYNCEDLYRICS' || id === 'LRC' || hasLrcTimestamps,
                content: stringVal
              };
              break;
            }
          }
        }
      }
      if (finalLyrics) break;
    }
  }

  return {
    title,
    artists,
    albumArtist: common.albumartist || null,
    album,
    year,
    trackNumber: common.track.no,
    discNumber: common.disk.no,
    totalTracks: common.track.of,
    totalDiscs: common.disk.of,

    genres,
    comment: common.comment ? common.comment.join(' ') : null,
    composer: common.composer ? common.composer.join(', ') : null,
    conductor: common.conductor ? common.conductor.join(', ') : null,
    isCompilation: common.compilation || false,

    audio: {
      codec: format.codec || 'unknown',
      bitrate: format.bitrate ? Math.floor(format.bitrate) : 0,
      sampleRate: format.sampleRate ? Math.floor(format.sampleRate) : 0,
      bitDepth: format.bitsPerSample ? Math.floor(format.bitsPerSample) : null,
      channels: format.numberOfChannels || 2,
      duration,
      lossless: format.lossless || false,
    },

    replayGain,

    file: {
      path: scanEvent.filePath,
      size: scanEvent.fileStats.size,
      hash: scanEvent.fileStats.hash,
      format: parse(scanEvent.filePath).ext.replace('.', ''),
      mtime: scanEvent.fileStats.mtime,
    },

    hasEmbeddedArtwork: (common.picture && common.picture.length > 0) || false,
    hasEmbeddedLyrics: finalLyrics !== null,
    lyrics: finalLyrics,
    artworkRef: null, // extracted in artwork module

    rawTags: config.preserveRawTags ? (raw.native as unknown as Record<string, string | string[]>) || {} : {},
  };
}
