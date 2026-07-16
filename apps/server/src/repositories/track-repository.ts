import { getDB, tracks, trackArtists } from '@nimusic/database';
import type { TrackMetadata } from '@nimusic/types';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';

export class TrackRepository {
  /**
   * Upserts a track into the database based on its file path.
   * Also manages the track-artist relations.
   */
  async upsertTrack(metadata: TrackMetadata, albumId: string | null, artistIds: string[]) {
    const db = getDB();
    
    // Check if track already exists by file path
    const existing = await db
      .select({ id: tracks.id, genres: tracks.genres })
      .from(tracks)
      .where(eq(tracks.filePath, metadata.file.path))
      .limit(1);

    const isExisting = existing.length > 0;
    const trackId = isExisting && existing[0] ? existing[0].id : nanoid();
    
    // Preserve existing genres if the incoming metadata has no genres embedded/fetched
    let finalGenres = metadata.genres;
    if (isExisting && existing[0] && (!metadata.genres || metadata.genres.length === 0)) {
      finalGenres = existing[0].genres;
    }

    const trackData = {
      id: trackId,
      title: metadata.title,
      artists: metadata.artists,
      albumArtist: metadata.albumArtist,
      album: metadata.album,
      albumId,
      year: metadata.year,
      trackNumber: metadata.trackNumber,
      discNumber: metadata.discNumber,
      totalTracks: metadata.totalTracks,
      totalDiscs: metadata.totalDiscs,
      genres: finalGenres,
      comment: metadata.comment,
      composer: metadata.composer,
      conductor: metadata.conductor,
      audioCodec: metadata.audio.codec,
      audioBitrate: metadata.audio.bitrate,
      audioSampleRate: metadata.audio.sampleRate,
      audioBitDepth: metadata.audio.bitDepth,
      audioChannels: metadata.audio.channels,
      audioDuration: metadata.audio.duration,
      audioLossless: metadata.audio.lossless,
      replayGainTrack: metadata.replayGain?.trackGain ?? null,
      replayGainTrackPeak: metadata.replayGain?.trackPeak ?? null,
      replayGainAlbum: metadata.replayGain?.albumGain ?? null,
      replayGainAlbumPeak: metadata.replayGain?.albumPeak ?? null,
      filePath: metadata.file.path,
      fileSize: metadata.file.size,
      fileHash: metadata.file.hash,
      fileFormat: metadata.file.format,
      fileMtime: metadata.file.mtime,
      hasEmbeddedArtwork: metadata.hasEmbeddedArtwork,
      hasEmbeddedLyrics: metadata.hasEmbeddedLyrics,
      lyrics: metadata.lyrics,
      artworkRef: metadata.artworkRef,
      isCompilation: metadata.isCompilation,
      updatedAt: new Date(),
    };

    if (isExisting) {
      await db
        .update(tracks)
        .set(trackData)
        .where(eq(tracks.id, trackId));
      
      // Clear old track-artist relations
      await db.delete(trackArtists).where(eq(trackArtists.trackId, trackId));
    } else {
      await db
        .insert(tracks)
        .values({
          ...trackData,
          createdAt: new Date(),
        });
    }

    // Insert track-artist relations
    if (artistIds.length > 0) {
      const values = artistIds.map(artistId => ({
        trackId,
        artistId,
        role: 'primary',
      }));
      await db.insert(trackArtists).values(values);
    }

    return trackId;
  }

  /**
   * Removes a track from the database by its file path.
   */
  async deleteTrackByPath(filePath: string) {
    const db = getDB();
    await db.delete(tracks).where(eq(tracks.filePath, filePath));
  }
}
